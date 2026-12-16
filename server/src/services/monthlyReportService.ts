import PDFDocument from "pdfkit";
import _ from "lodash";
import { User } from "../models/User";
import { Vehicle } from "../models/Vehicle";
import { FuelExpense } from "../models/FuelExpense";
import { MaintenanceExpense } from "../models/MaintenanceExpense";
import { OdometerLog } from "../models/OdometerLog";
import { getDefaultVehicle } from "./vehicleService";
import { getRideLedgerClientUrl, getRideLedgerLogoUrl, getSmtpCredentials, sendGmailMessage } from "../utils/mailer";
import { NotFoundError, BadRequestError } from "../errors/ApiError";
import { logger } from "../utils/logger";

export interface MonthlyVehicleSummary {
  vehicleId: string;
  name: string;
  plate: string;
  unit: string;
  currentOdometer: number;
  initialOdometer: number | null;
  finalOdometer: number | null;
  distanceCovered: number;
}

export interface MonthlyAnalytics {
  userId: string;
  userName: string;
  userEmail: string;
  currency: string;
  monthKey: string;
  monthLabel: string;
  vehicle: MonthlyVehicleSummary;
  totalSpend: number;
  fuelSpend: number;
  maintenanceSpend: number;
  totalLiters: number;
  avgRatePerLiter: number;
  totalDistance: number;
  avgDailyDistance: number;
  daysInMonth: number;
  avgEconomy: number;
  costPerKm: number;
  fuelCount: number;
  maintenanceCount: number;
  fuelLogs: Array<{
    date: string;
    station: string;
    odometer: number;
    distance: number;
    quantity: number;
    unitPrice: number;
    totalCost: number;
    economy: number | null;
    costPerKM: number | null;
  }>;
  maintenanceLogs: Array<{
    date: string;
    title: string;
    category: string;
    odometer: number;
    cost: number;
    provider: string;
  }>;
}

export function resolveTargetMonth(monthParam?: string): { year: number; monthIndex: number; monthKey: string } {
  if (monthParam) {
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthParam.trim());
    if (!match) {
      throw BadRequestError("Invalid month format. Use YYYY-MM (e.g. 2026-11)");
    }
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    return { year, monthIndex, monthKey: `${year}-${match[2]}` };
  }

  // Default to previous completed month in PKT (UTC+5) so 1:00 AM PKT on the 1st resolves cleanly
  const pktNow = new Date(Date.now() + 5 * 60 * 60 * 1000);
  const prev = new Date(Date.UTC(pktNow.getUTCFullYear(), pktNow.getUTCMonth() - 1, 1));
  const year = prev.getUTCFullYear();
  const monthIndex = prev.getUTCMonth();
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  return { year, monthIndex, monthKey };
}

function formatMonthLabel(year: number, monthIndex: number): string {
  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export async function gatherMonthlyAnalytics(
  userId: string,
  vehicleId: string,
  year: number,
  monthIndex: number
): Promise<MonthlyAnalytics> {
  const startCurrent = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const endCurrent = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const monthLabel = formatMonthLabel(year, monthIndex);

  const [user, vehicle, currentFuels, currentMaints, currentOdoLogs] = await Promise.all([
    User.findOne({ _id: userId, isDeleted: false })
      .select("name email preferences.currency")
      .lean(),
    Vehicle.findOne({ _id: vehicleId, userId, isDeleted: false })
      .select("_id name licensePlate mileageUnit currentOdometer")
      .lean(),
    FuelExpense.find({ userId, vehicleId, isDeleted: false, date: { $gte: startCurrent, $lt: endCurrent } })
      .select("date stationName odometer distanceTraveled quantity unitPrice totalCost computedEconomy costPerKM")
      .sort({ date: 1, odometer: 1 })
      .lean(),
    MaintenanceExpense.find({ userId, vehicleId, isDeleted: false, date: { $gte: startCurrent, $lt: endCurrent } })
      .select("date title category odometer cost serviceProvider")
      .sort({ date: 1, odometer: 1 })
      .lean(),
    OdometerLog.find({ userId, vehicleId, isDeleted: false, recordedAt: { $gte: startCurrent, $lt: endCurrent } })
      .select("odometer recordedAt")
      .sort({ recordedAt: 1 })
      .lean(),
  ]);

  if (!user) throw NotFoundError("User not found");
  if (!vehicle) throw NotFoundError("Vehicle not found");

  const currency = _.get(user, "preferences.currency", "PKR");
  const fuelSpend = _.round(_.sumBy(currentFuels, (f) => Number(_.get(f, "totalCost", 0))), 2);
  const maintenanceSpend = _.round(_.sumBy(currentMaints, (m) => Number(_.get(m, "cost", 0))), 2);
  const totalSpend = _.round(fuelSpend + maintenanceSpend, 2);

  const totalLiters = _.round(_.sumBy(currentFuels, (f) => Number(_.get(f, "quantity", 0))), 2);
  const avgRatePerLiter = totalLiters > 0 ? _.round(fuelSpend / totalLiters, 2) : 0;

  const validEconomies = currentFuels.map((f) => Number(f.computedEconomy)).filter((e) => e > 0);
  const avgEconomy = validEconomies.length > 0 ? _.round(_.mean(validEconomies), 2) : 0;

  const validCostsPerKm = currentFuels.map((f) => Number(f.costPerKM)).filter((c) => c > 0);
  const costPerKm = validCostsPerKm.length > 0 ? _.round(_.mean(validCostsPerKm), 2) : 0;

  const chronologicalReadings = [
    ...currentFuels.map((f) => ({ odometer: Number(f.odometer || 0), ts: new Date(f.date).getTime() })),
    ...currentMaints.map((m) => ({ odometer: Number(m.odometer || 0), ts: new Date(m.date).getTime() })),
    ...currentOdoLogs.map((o) => ({ odometer: Number(o.odometer || 0), ts: new Date(o.recordedAt).getTime() })),
  ]
    .filter((r) => r.odometer > 0)
    .sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : a.odometer - b.odometer));

  const initialOdometer = chronologicalReadings.length > 0 ? chronologicalReadings[0].odometer : null;
  const finalOdometer =
    chronologicalReadings.length > 0 ? chronologicalReadings[chronologicalReadings.length - 1].odometer : null;
  const totalDistance =
    initialOdometer !== null && finalOdometer !== null ? Math.max(0, finalOdometer - initialOdometer) : 0;
  const avgDailyDistance = daysInMonth > 0 ? _.round(totalDistance / daysInMonth, 2) : 0;

  return {
    userId,
    userName: user.name,
    userEmail: user.email,
    currency,
    monthKey,
    monthLabel,
    vehicle: {
      vehicleId: vehicle._id.toString(),
      name: vehicle.name,
      plate: _.get(vehicle, "licensePlate", ""),
      unit: _.get(vehicle, "mileageUnit", "km"),
      currentOdometer: Number(_.get(vehicle, "currentOdometer", 0)),
      initialOdometer,
      finalOdometer,
      distanceCovered: totalDistance,
    },
    totalSpend,
    fuelSpend,
    maintenanceSpend,
    totalLiters,
    avgRatePerLiter,
    totalDistance,
    avgDailyDistance,
    daysInMonth,
    avgEconomy,
    costPerKm,
    fuelCount: currentFuels.length,
    maintenanceCount: currentMaints.length,
    fuelLogs: currentFuels.map((f) => ({
      date: new Date(f.date).toISOString().slice(0, 10),
      station: _.get(f, "stationName") || "—",
      odometer: Number(_.get(f, "odometer", 0)),
      distance: Number(_.get(f, "distanceTraveled", 0)),
      quantity: Number(_.get(f, "quantity", 0)),
      unitPrice: Number(_.get(f, "unitPrice", 0)),
      totalCost: Number(_.get(f, "totalCost", 0)),
      economy: f.computedEconomy ? Number(f.computedEconomy) : null,
      costPerKM: f.costPerKM ? Number(f.costPerKM) : null,
    })),
    maintenanceLogs: currentMaints.map((m) => ({
      date: new Date(m.date).toISOString().slice(0, 10),
      title: m.title,
      category: _.get(m, "category", "Other"),
      odometer: Number(_.get(m, "odometer", 0)),
      cost: Number(_.get(m, "cost", 0)),
      provider: _.get(m, "serviceProvider") || "—",
    })),
  };
}

export async function generateMonthlyReportPdf(data: MonthlyAnalytics): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageWidth = doc.page.width - 80;
    const fmtMoney = (n: number) => `${data.currency} ${Math.round(n).toLocaleString("en-US")}`;
    const v = data.vehicle;

    const ensureSpace = (neededHeight: number) => {
      if (doc.y + neededHeight > doc.page.height - 45) {
        doc.addPage();
      }
    };

    // Dynamic-height table row renderer so multi-line text never overlaps or overflows borders
    const drawTableRow = (
      cols: string[],
      widths: number[],
      options: {
        isHeader?: boolean;
        headerFill?: string;
        fontSize?: number;
        cellPadX?: number;
        cellPadY?: number;
      } = {}
    ) => {
      const {
        isHeader = false,
        headerFill = "#1E293B",
        fontSize = 7.5,
        cellPadX = 4,
        cellPadY = 5,
      } = options;

      doc.font(isHeader ? "Helvetica-Bold" : "Helvetica").fontSize(fontSize);

      const maxTextHeight = cols.reduce((maxH, text, i) => {
        const cellWidth = Math.max(12, widths[i] - cellPadX * 2);
        const h = doc.heightOfString(text, { width: cellWidth });
        return Math.max(maxH, h);
      }, 0);

      const rowHeight = Math.max(18, Math.ceil(maxTextHeight + cellPadY * 2));
      ensureSpace(rowHeight + 2);

      const y = doc.y;
      if (isHeader) {
        doc.rect(40, y, pageWidth, rowHeight).fill(headerFill);
      } else {
        doc.rect(40, y, pageWidth, rowHeight).stroke("#E2E8F0");
      }

      let x = 40;
      cols.forEach((text, i) => {
        doc
          .fillColor(isHeader ? "#FFFFFF" : "#334155")
          .fontSize(fontSize)
          .font(isHeader ? "Helvetica-Bold" : "Helvetica")
          .text(text, x + cellPadX, y + cellPadY, { width: Math.max(12, widths[i] - cellPadX * 2) });
        x += widths[i];
      });

      doc.y = y + rowHeight;
    };

    // 1. Slate Header Banner
    const vehicleSubtitle = v.plate ? `${v.name} (${v.plate})` : v.name;
    doc.rect(0, 0, doc.page.width, 96).fill("#111827");
    doc.fillColor("#F8FAFC").fontSize(20).font("Helvetica-Bold").text("RideLedger", 40, 24);
    doc
      .fillColor("#14B8A6")
      .fontSize(10.5)
      .font("Helvetica-Bold")
      .text(`MONTHLY REPORT • ${data.monthLabel.toUpperCase()} • ${vehicleSubtitle.toUpperCase()}`, 40, 50, {
        width: pageWidth,
        ellipsis: true,
      });
    doc.fillColor("#94A3B8").fontSize(9).font("Helvetica").text(`${data.userName} (${data.userEmail})`, 40, 68);
    doc.fillColor("#94A3B8").fontSize(9).text(`Generated: ${new Date().toISOString().slice(0, 10)}`, doc.page.width - 170, 68, {
      width: 130,
      align: "right",
    });

    doc.y = 114;

    // 2. Executive KPI Summary (4 Cards)
    const cardGap = 10;
    const cardWidth = (pageWidth - cardGap * 3) / 4;
    const cardHeight = 76;
    const startY = doc.y;

    const distanceSubLine1 = `${data.avgDailyDistance.toFixed(1)} ${v.unit}/day avg`;
    const distanceSubLine2 = `${data.avgEconomy > 0 ? `${data.avgEconomy.toFixed(1)} ${v.unit}/L • ` : ""}${data.currency} ${data.costPerKm.toFixed(1)}/${v.unit}`;

    const kpis = [
      {
        label: "TOTAL SPEND",
        value: fmtMoney(data.totalSpend),
        sub: `${data.fuelCount + data.maintenanceCount} total log(s)`,
        sub2: "",
      },
      {
        label: "FUEL SPEND",
        value: fmtMoney(data.fuelSpend),
        sub: `${data.totalLiters.toFixed(1)} L (${data.fuelCount} refills)`,
        sub2: "",
      },
      {
        label: "MAINTENANCE",
        value: fmtMoney(data.maintenanceSpend),
        sub: `${data.maintenanceCount} service log(s)`,
        sub2: "",
      },
      {
        label: "DISTANCE & ECONOMY",
        value: `${Math.round(data.totalDistance).toLocaleString()} ${v.unit}`,
        sub: distanceSubLine1,
        sub2: distanceSubLine2,
      },
    ];

    kpis.forEach((kpi, idx) => {
      const x = 40 + idx * (cardWidth + cardGap);
      doc.roundedRect(x, startY, cardWidth, cardHeight, 8).fillAndStroke("#F8FAFC", "#E2E8F0");
      doc.fillColor("#475569").fontSize(7.5).font("Helvetica-Bold").text(kpi.label, x + 10, startY + 10, {
        width: cardWidth - 20,
        lineBreak: false,
        ellipsis: true,
      });
      doc.fillColor("#0F172A").fontSize(12).font("Helvetica-Bold").text(kpi.value, x + 10, startY + 24, {
        width: cardWidth - 20,
        lineBreak: false,
        ellipsis: true,
      });
      doc.fillColor("#334155").fontSize(7.5).font("Helvetica").text(kpi.sub, x + 10, startY + 43, {
        width: cardWidth - 20,
        lineBreak: false,
        ellipsis: true,
      });
      if (kpi.sub2) {
        doc.fillColor("#334155").fontSize(7.2).font("Helvetica").text(kpi.sub2, x + 10, startY + 55, {
          width: cardWidth - 20,
          lineBreak: false,
          ellipsis: true,
        });
      }
    });

    doc.y = startY + cardHeight + 18;

    // 3. Visual Spend Split Bar (Fuel vs Maintenance)
    if (data.totalSpend > 0) {
      ensureSpace(65);
      doc.fillColor("#0F172A").fontSize(11).font("Helvetica-Bold").text("Spend Distribution", 40, doc.y);
      doc.moveDown(0.4);
      const barY = doc.y;
      const fuelRatio = data.fuelSpend / data.totalSpend;
      const fuelW = Math.max(4, Math.round(pageWidth * fuelRatio));
      doc.roundedRect(40, barY, pageWidth, 14, 5).fill("#0EA5E9");
      if (fuelW > 0) {
        doc.roundedRect(40, barY, fuelW, 14, 5).fill("#14B8A6");
      }
      const fuelPct = Math.round(fuelRatio * 100);
      const legendY = barY + 22;
      doc.circle(45, legendY + 4, 4).fill("#14B8A6");
      doc.fillColor("#0F766E").fontSize(8.5).font("Helvetica-Bold").text(
        `Fuel: ${fuelPct}% (${fmtMoney(data.fuelSpend)})`,
        54,
        legendY
      );
      doc.circle(235, legendY + 4, 4).fill("#0EA5E9");
      doc.fillColor("#0369A1").fontSize(8.5).font("Helvetica-Bold").text(
        `Maintenance: ${100 - fuelPct}% (${fmtMoney(data.maintenanceSpend)})`,
        244,
        legendY
      );
      doc.y = legendY + 24;
    }

    // 4. Vehicle Summary
    ensureSpace(65);
    doc.fillColor("#0F172A").fontSize(11).font("Helvetica-Bold").text("Vehicle Summary", 40, doc.y);
    doc.moveDown(0.4);
    const vWidths = [125, 85, 85, 75, 75, 70];
    drawTableRow(["Vehicle", "Initial Odo", "Final Odo", "Fuel", "Maintenance", "Total"], vWidths, {
      isHeader: true,
      headerFill: "#1E293B",
      fontSize: 8,
    });
    drawTableRow(
      [
        vehicleSubtitle,
        v.initialOdometer !== null ? `${v.initialOdometer.toLocaleString()} ${v.unit}` : "—",
        v.finalOdometer !== null ? `${v.finalOdometer.toLocaleString()} ${v.unit}` : "—",
        fmtMoney(data.fuelSpend),
        fmtMoney(data.maintenanceSpend),
        fmtMoney(data.totalSpend),
      ],
      vWidths,
      { fontSize: 8 }
    );
    doc.moveDown(1);

    // 5. Detailed Fuel Logs (Teal Fuel Header)
    if (data.fuelLogs.length > 0) {
      ensureSpace(55);
      doc.fillColor("#0F766E").fontSize(11).font("Helvetica-Bold").text(`Fuel Logs (${data.fuelLogs.length})`, 40, doc.y);
      doc.moveDown(0.4);
      const fWidths = [56, 86, 54, 50, 44, 42, 56, 52, 75];
      drawTableRow(
        ["Date", "Station", "Odometer", "Distance", "Qty (L)", "Rate", "Economy", "Cost/km", "Total"],
        fWidths,
        { isHeader: true, headerFill: "#14B8A6", fontSize: 7.2 }
      );
      for (const f of data.fuelLogs) {
        const cpk = f.costPerKM !== null && f.costPerKM > 0 ? `${data.currency} ${f.costPerKM.toFixed(1)}` : "—";
        drawTableRow(
          [
            f.date,
            f.station,
            f.odometer.toLocaleString(),
            f.distance > 0 ? `${Math.round(f.distance).toLocaleString()} ${v.unit}` : "—",
            f.quantity.toFixed(1),
            f.unitPrice.toFixed(0),
            f.economy !== null && f.economy > 0 ? `${f.economy.toFixed(1)} ${v.unit}/L` : "—",
            cpk,
            fmtMoney(f.totalCost),
          ],
          fWidths,
          { fontSize: 7.2 }
        );
      }
      doc.moveDown(1);
    }

    // 6. Detailed Maintenance Logs (Sky Maintenance Header matching webapp)
    if (data.maintenanceLogs.length > 0) {
      ensureSpace(55);
      doc
        .fillColor("#0369A1")
        .fontSize(11)
        .font("Helvetica-Bold")
        .text(`Maintenance Logs (${data.maintenanceLogs.length})`, 40, doc.y);
      doc.moveDown(0.4);
      const mWidths = [65, 130, 85, 100, 60, 75];
      drawTableRow(["Date", "Service", "Category", "Workshop", "Odometer", "Cost"], mWidths, {
        isHeader: true,
        headerFill: "#0EA5E9",
        fontSize: 7.5,
      });
      for (const m of data.maintenanceLogs) {
        drawTableRow(
          [m.date, m.title, m.category, m.provider, m.odometer.toLocaleString(), fmtMoney(m.cost)],
          mWidths,
          { fontSize: 7.5 }
        );
      }
    }

    doc.end();
  });
}

export function buildMonthlyReportEmailHtml(data: MonthlyAnalytics, filename: string): string {
  const clientUrl = getRideLedgerClientUrl();
  const logoUrl = getRideLedgerLogoUrl();
  const fmtMoney = (n: number) => `${data.currency} ${Math.round(n).toLocaleString("en-US")}`;
  const v = data.vehicle;

  const statusBadge = `${Math.round(data.totalDistance).toLocaleString()} ${v.unit} Covered`;
  const odoRange =
    v.initialOdometer !== null && v.finalOdometer !== null
      ? `${v.initialOdometer.toLocaleString()} &rarr; ${v.finalOdometer.toLocaleString()} ${v.unit}`
      : `Current: ${v.currentOdometer.toLocaleString()} ${v.unit}`;
  const avgEcoText = data.avgEconomy > 0 ? `${data.avgEconomy.toFixed(1)} ${v.unit}/L` : "—";
  const avgCpkText = data.costPerKm > 0 ? `${data.currency} ${data.costPerKm.toFixed(1)}/${v.unit}` : "—";
  const avgDailyText = `${data.avgDailyDistance.toFixed(1)} ${v.unit}/day`;

  const fuelLogRows = data.fuelLogs
    .map((f) => {
      const distText = f.distance > 0 ? `${Math.round(f.distance).toLocaleString()} ${v.unit}` : "—";
      const ecoText = f.economy !== null && f.economy > 0 ? `${f.economy.toFixed(1)} ${v.unit}/L` : "—";
      const cpkText = f.costPerKM !== null && f.costPerKM > 0 ? `${data.currency} ${f.costPerKM.toFixed(1)}/${v.unit}` : "—";
      return `
        <tr>
          <td class="hide-mobile log-cell" valign="top" style="padding: 8px 12px; border-bottom: 1px solid #262D3D; color: #CBD5E1; font-size: 12px; white-space: nowrap;">${f.date}</td>
          <td class="log-cell" valign="top" style="padding: 8px 10px; border-bottom: 1px solid #262D3D; color: #E2E8F0; font-size: 12px; overflow-wrap: anywhere; word-break: break-word;">
            <div class="mobile-only" style="display: none; font-size: 10px; color: #14B8A6; font-weight: 600; margin-bottom: 2px;">${f.date}</div>
            ${f.station}
            <div style="font-size: 10px; color: #94A3B8; margin-top: 2px;">Odo: ${f.odometer.toLocaleString()} &bull; ${distText}</div>
            <div class="mobile-only" style="display: none; font-size: 10px; color: #CBD5E1; margin-top: 3px;">${ecoText} &bull; ${cpkText}</div>
          </td>
          <td class="hide-mobile log-cell" align="right" valign="top" style="padding: 8px 10px; border-bottom: 1px solid #262D3D; color: #CBD5E1; font-size: 12px;">
            <div style="white-space: nowrap;">${f.quantity.toFixed(1)} L</div>
            <div style="font-size: 10px; color: #94A3B8; margin-top: 2px;">${ecoText} &bull; ${cpkText}</div>
          </td>
          <td class="log-cell" align="right" valign="top" style="padding: 8px 12px; border-bottom: 1px solid #262D3D; color: #14B8A6; font-size: 12px; font-weight: 700; white-space: nowrap;">
            ${fmtMoney(f.totalCost)}
            <div class="mobile-only" style="display: none; font-size: 10px; font-weight: 400; color: #94A3B8; margin-top: 2px;">${f.quantity.toFixed(1)} L</div>
          </td>
        </tr>
      `;
    })
    .join("");

  const maintLogRows = data.maintenanceLogs
    .map(
      (m) => `
        <tr>
          <td class="hide-mobile log-cell" valign="top" style="padding: 8px 12px; border-bottom: 1px solid #262D3D; color: #CBD5E1; font-size: 12px; white-space: nowrap;">${m.date}</td>
          <td class="log-cell" valign="top" style="padding: 8px 10px; border-bottom: 1px solid #262D3D; color: #E2E8F0; font-size: 12px; overflow-wrap: anywhere; word-break: break-word;">
            <div class="mobile-only" style="display: none; font-size: 10px; color: #0EA5E9; font-weight: 600; margin-bottom: 2px;">${m.date}</div>
            ${m.title}
            <div style="font-size: 10px; color: #94A3B8; margin-top: 1px;">${m.category}${m.provider !== "—" ? ` &bull; ${m.provider}` : ""}</div>
            <div class="mobile-only" style="display: none; font-size: 10px; color: #94A3B8; margin-top: 2px;">Odo: ${m.odometer.toLocaleString()}</div>
          </td>
          <td class="hide-mobile log-cell" align="right" valign="top" style="padding: 8px 10px; border-bottom: 1px solid #262D3D; color: #94A3B8; font-size: 12px; white-space: nowrap;">
            ${m.odometer.toLocaleString()}
          </td>
          <td class="log-cell" align="right" valign="top" style="padding: 8px 12px; border-bottom: 1px solid #262D3D; color: #0EA5E9; font-size: 12px; font-weight: 700; white-space: nowrap;">
            ${fmtMoney(m.cost)}
          </td>
        </tr>
      `
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * {
      box-sizing: border-box;
    }
    @media only screen and (max-width: 600px) {
      .email-body {
        padding: 10px 8px !important;
      }
      .email-card {
        width: 100% !important;
        max-width: 100% !important;
        table-layout: fixed !important;
        border-radius: 12px !important;
      }
      .header-pad {
        padding: 16px 14px !important;
      }
      .section-pad {
        padding-left: 14px !important;
        padding-right: 14px !important;
      }
      .stack-table,
      .stack-table > tbody,
      .stack-table > tbody > tr,
      .stack-table > tr {
        display: block !important;
        width: 100% !important;
      }
      .stack-col {
        display: block !important;
        width: 100% !important;
      }
      .badge-col {
        display: block !important;
        width: 100% !important;
        text-align: left !important;
        padding-top: 10px !important;
      }
      .kpi-card {
        display: block !important;
        width: 100% !important;
      }
      .kpi-spacer {
        display: block !important;
        width: 100% !important;
        height: 8px !important;
        padding: 0 !important;
      }
      .summary-right {
        display: block !important;
        width: 100% !important;
        text-align: left !important;
        padding-top: 8px !important;
      }
      .metric-col-first {
        display: block !important;
        width: 100% !important;
        padding: 0 0 8px 0 !important;
        text-align: left !important;
      }
      .metric-col {
        display: block !important;
        width: 100% !important;
        padding: 8px 0 !important;
        text-align: left !important;
        border-left: 0 !important;
        border-right: 0 !important;
        border-top: 1px solid #262D3D !important;
      }
      .metric-col-last {
        display: block !important;
        width: 100% !important;
        padding: 8px 0 0 0 !important;
        text-align: left !important;
        border-top: 1px solid #262D3D !important;
      }
      .hide-mobile {
        display: none !important;
      }
      .mobile-only {
        display: block !important;
      }
      .log-head,
      .log-cell {
        padding: 8px 10px !important;
        font-size: 11px !important;
      }
    }
  </style>
</head>
<body class="email-body" style="margin: 0; padding: 24px 12px; background-color: #0B0D11; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #F8FAFC;">
  <table role="presentation" class="email-card" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; margin: 0 auto; background-color: #151922; border: 1px solid #262D3D; border-radius: 16px; overflow: hidden;">
    <tr>
      <td class="header-pad" style="padding: 22px 24px; border-bottom: 1px solid #262D3D; background-color: #11151D;">
        <table role="presentation" class="stack-table" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td class="stack-col" valign="middle">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="52" valign="middle">
                    <img src="${logoUrl}" alt="RideLedger" width="42" height="42" style="display: block; border-radius: 10px; border: 1px solid #262D3D;" />
                  </td>
                  <td valign="middle" style="padding-left: 10px;">
                    <div style="font-size: 17px; font-weight: 700; color: #F8FAFC; line-height: 1.2;">RideLedger <span style="font-weight: 500; color: #94A3B8; font-size: 14px;">(${v.name})</span></div>
                    <div style="font-size: 12px; color: #94A3B8; margin-top: 2px;">${data.monthLabel} Analytic Report</div>
                  </td>
                </tr>
              </table>
            </td>
            <td class="badge-col" align="right" valign="middle">
              <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background-color: rgba(20, 184, 166, 0.14); border: 1px solid rgba(20, 184, 166, 0.35); color: #14B8A6; font-size: 11px; font-weight: 600; white-space: nowrap;">
                ${statusBadge}
              </span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td class="section-pad" style="padding: 20px 24px 12px 24px;">
        <table role="presentation" class="stack-table" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td class="kpi-card" width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Total Spend</div>
              <div style="font-size: 16px; font-weight: 700; color: #3B82F6; margin-top: 4px;">${fmtMoney(data.totalSpend)}</div>
            </td>
            <td class="kpi-spacer" width="2%"></td>
            <td class="kpi-card" width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Fuel (${data.fuelCount} &bull; ${data.totalLiters.toFixed(0)} L)</div>
              <div style="font-size: 16px; font-weight: 700; color: #14B8A6; margin-top: 4px;">${fmtMoney(data.fuelSpend)}</div>
            </td>
            <td class="kpi-spacer" width="2%"></td>
            <td class="kpi-card" width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Maintenance (${data.maintenanceCount})</div>
              <div style="font-size: 16px; font-weight: 700; color: #0EA5E9; margin-top: 4px;">${fmtMoney(data.maintenanceSpend)}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td class="section-pad" style="padding: 8px 24px 8px 24px;">
        <div style="font-size: 12px; font-weight: 600; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">
          Vehicle Summary
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; overflow: hidden; margin-bottom: 10px;">
          <tr>
            <td style="padding: 12px 14px; border-bottom: 1px solid #1E293B;">
              <table role="presentation" class="stack-table" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td class="stack-col" valign="middle">
                    <div style="font-size: 15px; font-weight: 700; color: #F8FAFC;">${v.name}</div>
                    <div style="font-size: 11px; color: #94A3B8; margin-top: 2px;">${odoRange} &bull; <span style="color: #14B8A6; font-weight: 600;">${v.distanceCovered.toLocaleString()} ${v.unit} covered</span></div>
                  </td>
                  <td class="summary-right" align="right" valign="middle" style="white-space: nowrap;">
                    <div style="font-size: 15px; font-weight: 700; color: #14B8A6;">${fmtMoney(data.totalSpend)}</div>
                    <div style="font-size: 11px; color: #94A3B8; margin-top: 2px;">${data.totalLiters.toFixed(1)} L fuel</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; background-color: #11151D;">
              <table role="presentation" class="stack-table" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td class="metric-col-first" width="33%" style="padding-right: 6px;">
                    <div style="font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em;">Avg Daily</div>
                    <div style="font-size: 12px; font-weight: 700; color: #E2E8F0; margin-top: 2px;">${avgDailyText}</div>
                  </td>
                  <td class="metric-col" width="34%" style="padding: 0 6px; border-left: 1px solid #262D3D; border-right: 1px solid #262D3D;">
                    <div style="font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em;">Avg Economy</div>
                    <div style="font-size: 12px; font-weight: 700; color: #14B8A6; margin-top: 2px;">${avgEcoText}</div>
                  </td>
                  <td class="metric-col-last" width="33%" align="right" style="padding-left: 6px;">
                    <div style="font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em;">Avg Cost</div>
                    <div style="font-size: 12px; font-weight: 700; color: #38BDF8; margin-top: 2px;">${avgCpkText}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td class="section-pad" style="padding: 0 24px 18px 24px;">
        <div style="font-size: 12px; font-weight: 600; color: #14B8A6; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">
          Fuel Logs (${data.fuelLogs.length})
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; overflow: hidden;">
          <tr style="background-color: rgba(20, 184, 166, 0.14);">
            <th class="hide-mobile log-head" align="left" style="padding: 9px 12px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #14B8A6; font-weight: 600;">Date</th>
            <th class="log-head" align="left" style="padding: 9px 10px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #14B8A6; font-weight: 600;">Station</th>
            <th class="hide-mobile log-head" align="right" style="padding: 9px 10px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #14B8A6; font-weight: 600;">Fuel Metrics</th>
            <th class="log-head" align="right" style="padding: 9px 12px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #14B8A6; font-weight: 600;">Total</th>
          </tr>
          ${fuelLogRows || `<tr><td colspan="4" style="padding: 12px 14px; color: #94A3B8; font-size: 12px;">No fuel logs recorded this month</td></tr>`}
        </table>
      </td>
    </tr>

    <tr>
      <td class="section-pad" style="padding: 0 24px 18px 24px;">
        <div style="font-size: 12px; font-weight: 600; color: #0EA5E9; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">
          Maintenance Logs (${data.maintenanceLogs.length})
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; overflow: hidden;">
          <tr style="background-color: rgba(14, 165, 233, 0.14);">
            <th class="hide-mobile log-head" align="left" style="padding: 9px 12px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #0EA5E9; font-weight: 600;">Date</th>
            <th class="log-head" align="left" style="padding: 9px 10px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #0EA5E9; font-weight: 600;">Service</th>
            <th class="hide-mobile log-head" align="right" style="padding: 9px 10px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #0EA5E9; font-weight: 600;">Odometer</th>
            <th class="log-head" align="right" style="padding: 9px 12px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #0EA5E9; font-weight: 600;">Cost</th>
          </tr>
          ${maintLogRows || `<tr><td colspan="4" style="padding: 12px 14px; color: #94A3B8; font-size: 12px;">No maintenance logs recorded this month</td></tr>`}
        </table>
      </td>
    </tr>

    <tr>
      <td class="section-pad" style="padding: 0 24px 20px 24px;">
        <div style="background-color: rgba(59, 130, 246, 0.08); border: 1px solid rgba(59, 130, 246, 0.25); border-radius: 12px; padding: 12px 14px; font-size: 12px; color: #CBD5E1; line-height: 1.5; overflow-wrap: anywhere; word-break: break-word;">
          <div><strong style="color: #F8FAFC;">Attached PDF Report:</strong> <code style="color: #38BDF8;">${filename}</code></div>
          <div style="margin-top: 4px;">Includes spend distribution, initial/final odometer readings, distance covered (${Math.round(data.totalDistance).toLocaleString()} ${v.unit}), and full refill &amp; service logs.</div>
        </div>
      </td>
    </tr>

    <tr>
      <td class="section-pad" style="padding: 14px 24px; border-top: 1px solid #262D3D; background-color: #11151D; font-size: 11px; color: #64748B;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td>Monthly Report &bull; RideLedger</td>
            <td align="right">
              <a href="${clientUrl}/settings" style="color: #14B8A6; text-decoration: none; font-weight: 600;">Open Settings &rarr;</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function runMonthlyReportCron(options?: {
  month?: string;
  previewOnly?: boolean;
}): Promise<{ monthKey: string; sent: number; html?: string }> {
  const { year, monthIndex, monthKey } = resolveTargetMonth(options?.month);
  const users = await User.find({ isDeleted: false }).select("_id email").lean();

  if (options?.previewOnly) {
    const targetUser = users[0];
    if (!targetUser) {
      throw NotFoundError("No users found for preview");
    }
    const defaultVehicle = await getDefaultVehicle(targetUser._id.toString());
    if (!defaultVehicle) {
      throw NotFoundError("No vehicle found for preview");
    }
    const analytics = await gatherMonthlyAnalytics(
      targetUser._id.toString(),
      defaultVehicle._id.toString(),
      year,
      monthIndex
    );
    const filename = `rideledger-report-${monthKey}.pdf`;
    return {
      monthKey,
      sent: 0,
      html: buildMonthlyReportEmailHtml(analytics, filename),
    };
  }

  const { defaultTo } = getSmtpCredentials();
  let sent = 0;

  for (const user of users) {
    const userId = user._id.toString();
    const defaultVehicle = await getDefaultVehicle(userId);
    if (!defaultVehicle) continue;

    const analytics = await gatherMonthlyAnalytics(userId, defaultVehicle._id.toString(), year, monthIndex);
    const pdfBuffer = await generateMonthlyReportPdf(analytics);
    const filename = `rideledger-report-${monthKey}.pdf`;
    const html = buildMonthlyReportEmailHtml(analytics, filename);
    const recipient = user.email || defaultTo;
    if (!recipient) continue;

    await sendGmailMessage({
      fromName: "RideLedger Reports",
      to: recipient,
      subject: `RideLedger Monthly Report • ${analytics.monthLabel}`,
      text: `Your ${analytics.monthLabel} RideLedger report for ${analytics.vehicle.name} is attached (${filename}). Total spend: ${analytics.currency} ${Math.round(analytics.totalSpend).toLocaleString()}.`,
      html,
      attachments: [
        {
          filename,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });
    sent++;
  }

  logger.info(`[MonthlyReport] Sent ${sent} report(s) for ${monthKey}`);
  return { monthKey, sent };
}
