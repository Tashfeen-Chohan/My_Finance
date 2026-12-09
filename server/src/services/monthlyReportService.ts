import PDFDocument from "pdfkit";
import { User } from "../models/User";
import { Vehicle } from "../models/Vehicle";
import { FuelExpense } from "../models/FuelExpense";
import { MaintenanceExpense } from "../models/MaintenanceExpense";
import { OdometerLog } from "../models/OdometerLog";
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
  fuelSpend: number;
  maintenanceSpend: number;
  totalSpend: number;
  liters: number;
  avgEconomy: number;
  avgCostPerKm: number;
  avgDailyDistance: number;
}

export interface MonthlyAnalytics {
  userId: string;
  userName: string;
  userEmail: string;
  currency: string;
  monthKey: string;
  monthLabel: string;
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
  perVehicle: MonthlyVehicleSummary[];
  fuelLogs: Array<{
    date: string;
    vehicleName: string;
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
    vehicleName: string;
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

  // Default to previous completed month (e.g. on Dec 1st -> November)
  const now = new Date();
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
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
  year: number,
  monthIndex: number
): Promise<MonthlyAnalytics> {
  const user = await User.findOne({ _id: userId, isDeleted: false })
    .select("name email preferences.currency")
    .lean();
  if (!user) {
    throw NotFoundError("User not found");
  }

  const startCurrent = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const endCurrent = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const monthLabel = formatMonthLabel(year, monthIndex);

  const [vehicles, currentFuels, currentMaints, currentOdoLogs] = await Promise.all([
    Vehicle.find({ userId, isDeleted: false })
      .select("_id name licensePlate mileageUnit currentOdometer")
      .lean(),
    FuelExpense.find({ userId, isDeleted: false, date: { $gte: startCurrent, $lt: endCurrent } })
      .select("vehicleId date stationName odometer distanceTraveled quantity unitPrice totalCost computedEconomy costPerKM")
      .sort({ date: 1, odometer: 1 })
      .lean(),
    MaintenanceExpense.find({ userId, isDeleted: false, date: { $gte: startCurrent, $lt: endCurrent } })
      .select("vehicleId date title category odometer cost serviceProvider")
      .sort({ date: 1, odometer: 1 })
      .lean(),
    OdometerLog.find({ userId, isDeleted: false, recordedAt: { $gte: startCurrent, $lt: endCurrent } })
      .select("vehicleId odometer recordedAt")
      .sort({ recordedAt: 1 })
      .lean(),
  ]);

  const vehicleMap = new Map(vehicles.map((v) => [v._id.toString(), v]));
  const currency = user.preferences?.currency || "PKR";

  const fuelSpend = currentFuels.reduce((sum, f) => sum + (Number(f.totalCost) || 0), 0);
  const maintenanceSpend = currentMaints.reduce((sum, m) => sum + (Number(m.cost) || 0), 0);
  const totalSpend = fuelSpend + maintenanceSpend;

  const totalLiters = currentFuels.reduce((sum, f) => sum + (Number(f.quantity) || 0), 0);
  const avgRatePerLiter = totalLiters > 0 ? fuelSpend / totalLiters : 0;

  const validEconomies = currentFuels.map((f) => Number(f.computedEconomy)).filter((e) => !Number.isNaN(e) && e > 0);
  const avgEconomy =
    validEconomies.length > 0
      ? validEconomies.reduce((a, b) => a + b, 0) / validEconomies.length
      : 0;

  // Per-vehicle breakdown with initial/final odometer & distance covered
  const perVehicle: MonthlyVehicleSummary[] = vehicles.map((v) => {
    const vid = v._id.toString();
    const vFuels = currentFuels.filter((f) => f.vehicleId.toString() === vid);
    const vMaints = currentMaints.filter((m) => m.vehicleId.toString() === vid);
    const vOdoLogs = currentOdoLogs.filter((o) => o.vehicleId.toString() === vid);
    const vFuelSpend = vFuels.reduce((s, f) => s + (Number(f.totalCost) || 0), 0);
    const vMaintSpend = vMaints.reduce((s, m) => s + (Number(m.cost) || 0), 0);
    const vLiters = vFuels.reduce((s, f) => s + (Number(f.quantity) || 0), 0);
    const vEcons = vFuels.map((f) => Number(f.computedEconomy)).filter((e) => !Number.isNaN(e) && e > 0);
    const vAvgEcon = vEcons.length > 0 ? vEcons.reduce((a, b) => a + b, 0) / vEcons.length : 0;

    // Chronological readings (Fuel + Maintenance + OdometerLog) within the target month
    const chronologicalReadings = [
      ...vFuels.map((f) => ({ odometer: Number(f.odometer || 0), ts: new Date(f.date).getTime() })),
      ...vMaints.map((m) => ({ odometer: Number(m.odometer || 0), ts: new Date(m.date).getTime() })),
      ...vOdoLogs.map((o) => ({ odometer: Number(o.odometer || 0), ts: new Date(o.recordedAt).getTime() })),
    ]
      .filter((r) => r.odometer > 0)
      .sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : a.odometer - b.odometer));

    const initialOdometer = chronologicalReadings.length > 0 ? chronologicalReadings[0].odometer : null;
    const finalOdometer =
      chronologicalReadings.length > 0
        ? chronologicalReadings[chronologicalReadings.length - 1].odometer
        : null;
    const distanceCovered =
      initialOdometer !== null && finalOdometer !== null
        ? Math.max(0, finalOdometer - initialOdometer)
        : 0;

    return {
      vehicleId: vid,
      name: v.name,
      plate: v.licensePlate || "",
      unit: v.mileageUnit || "km",
      currentOdometer: Number(v.currentOdometer || 0),
      initialOdometer,
      finalOdometer,
      distanceCovered,
      fuelSpend: vFuelSpend,
      maintenanceSpend: vMaintSpend,
      totalSpend: vFuelSpend + vMaintSpend,
      liters: vLiters,
      avgEconomy: vAvgEcon,
      avgCostPerKm: distanceCovered > 0 ? vFuelSpend / distanceCovered : 0,
      avgDailyDistance: daysInMonth > 0 ? distanceCovered / daysInMonth : 0,
    };
  });

  const totalDistance = perVehicle.reduce((sum, v) => sum + v.distanceCovered, 0);
  const avgDailyDistance = daysInMonth > 0 ? totalDistance / daysInMonth : 0;
  const costPerKm = totalDistance > 0 ? fuelSpend / totalDistance : 0;

  return {
    userId,
    userName: user.name,
    userEmail: user.email,
    currency,
    monthKey,
    monthLabel,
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
    perVehicle,
    fuelLogs: currentFuels.map((f) => ({
      date: new Date(f.date).toISOString().slice(0, 10),
      vehicleName: vehicleMap.get(f.vehicleId.toString())?.name || "Vehicle",
      station: f.stationName || "—",
      odometer: Number(f.odometer || 0),
      distance: Number(f.distanceTraveled || 0),
      quantity: Number(f.quantity || 0),
      unitPrice: Number(f.unitPrice || 0),
      totalCost: Number(f.totalCost || 0),
      economy: f.computedEconomy ? Number(f.computedEconomy) : null,
      costPerKM: f.costPerKM ? Number(f.costPerKM) : null,
    })),
    maintenanceLogs: currentMaints.map((m) => ({
      date: new Date(m.date).toISOString().slice(0, 10),
      vehicleName: vehicleMap.get(m.vehicleId.toString())?.name || "Vehicle",
      title: m.title,
      category: m.category || "Other",
      odometer: Number(m.odometer || 0),
      cost: Number(m.cost || 0),
      provider: m.serviceProvider || "—",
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

    const ensureSpace = (neededHeight: number) => {
      if (doc.y + neededHeight > doc.page.height - 50) {
        doc.addPage();
      }
    };

    // 1. Slate Header Banner
    doc.rect(0, 0, doc.page.width, 96).fill("#111827");
    doc.fillColor("#F8FAFC").fontSize(20).font("Helvetica-Bold").text("RideLedger", 40, 26);
    doc.fillColor("#14B8A6").fontSize(11).font("Helvetica-Bold").text(`MONTHLY ANALYTIC REPORT • ${data.monthLabel.toUpperCase()}`, 40, 52);
    doc.fillColor("#94A3B8").fontSize(9).font("Helvetica").text(`${data.userName} (${data.userEmail})`, 40, 68);
    doc.fillColor("#94A3B8").fontSize(9).text(`Generated: ${new Date().toISOString().slice(0, 10)}`, doc.page.width - 170, 68, {
      width: 130,
      align: "right",
    });

    doc.y = 116;

    // 2. Executive KPI Summary (4 Cards)
    const cardGap = 10;
    const cardWidth = (pageWidth - cardGap * 3) / 4;
    const cardHeight = 72;
    const startY = doc.y;

    const distanceSubLine1 = `${data.avgDailyDistance.toFixed(1)} km/day avg`;
    const distanceSubLine2 = `${data.avgEconomy > 0 ? `${data.avgEconomy.toFixed(1)} km/L • ` : ""}${data.currency} ${data.costPerKm.toFixed(1)}/km`;

    const kpis = [
      {
        label: "TOTAL SPEND",
        value: fmtMoney(data.totalSpend),
        sub: `${data.fuelCount + data.maintenanceCount} total log(s)`,
        sub2: "",
        color: "#3B82F6",
      },
      {
        label: "FUEL SPEND",
        value: fmtMoney(data.fuelSpend),
        sub: `${data.totalLiters.toFixed(1)} L (${data.fuelCount} refills)`,
        sub2: "",
        color: "#14B8A6",
      },
      {
        label: "MAINTENANCE",
        value: fmtMoney(data.maintenanceSpend),
        sub: `${data.maintenanceCount} service log(s)`,
        sub2: "",
        color: "#0EA5E9",
      },
      {
        label: "DISTANCE & ECONOMY",
        value: `${Math.round(data.totalDistance).toLocaleString()} km`,
        sub: distanceSubLine1,
        sub2: distanceSubLine2,
        color: "#0F172A",
      },
    ];

    kpis.forEach((kpi, idx) => {
      const x = 40 + idx * (cardWidth + cardGap);
      doc.roundedRect(x, startY, cardWidth, cardHeight, 8).fillAndStroke("#F8FAFC", "#E2E8F0");
      doc.fillColor("#000000").fontSize(7.5).font("Helvetica-Bold").text(kpi.label, x + 10, startY + 10, { width: cardWidth - 20 });
      doc.fillColor("#000000").fontSize(12.5).font("Helvetica-Bold").text(kpi.value, x + 10, startY + 23, { width: cardWidth - 20 });
      doc.fillColor("#000000").fontSize(7.5).font("Helvetica").text(kpi.sub, x + 10, startY + 42, { width: cardWidth - 20 });
      if (kpi.sub2) {
        doc.fillColor("#000000").fontSize(7.5).font("Helvetica").text(kpi.sub2, x + 10, startY + 53, { width: cardWidth - 20 });
      }
    });

    doc.y = startY + cardHeight + 20;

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

    // 4. Vehicle Summary Table (with Initial & Final Odometer + Distance Covered)
    if (data.perVehicle.length > 0) {
      ensureSpace(60 + data.perVehicle.length * 20);
      doc.fillColor("#0F172A").fontSize(11).font("Helvetica-Bold").text("Fleet Summary", 40, doc.y);
      doc.moveDown(0.4);

      const drawRow = (cols: string[], widths: number[], isHeader = false) => {
        ensureSpace(20);
        const y = doc.y;
        if (isHeader) {
          doc.rect(40, y - 3, pageWidth, 18).fill("#1E293B");
        } else {
          doc.rect(40, y - 3, pageWidth, 18).stroke("#E2E8F0");
        }
        let x = 46;
        cols.forEach((text, i) => {
          doc
            .fillColor(isHeader ? "#F8FAFC" : "#1E293B")
            .fontSize(8)
            .font(isHeader ? "Helvetica-Bold" : "Helvetica")
            .text(text, x, y + 2, { width: widths[i] - 6, ellipsis: true });
          x += widths[i];
        });
        doc.y = y + 18;
      };

      const vWidths = [115, 80, 80, 80, 80, 80];
      drawRow(["Vehicle", "Initial Odo", "Final Odo", "Fuel", "Maintenance", "Total"], vWidths, true);
      for (const v of data.perVehicle) {
        drawRow(
          [
            v.name,
            v.initialOdometer !== null ? `${v.initialOdometer.toLocaleString()} ${v.unit}` : "—",
            v.finalOdometer !== null ? `${v.finalOdometer.toLocaleString()} ${v.unit}` : "—",
            fmtMoney(v.fuelSpend),
            fmtMoney(v.maintenanceSpend),
            fmtMoney(v.totalSpend),
          ],
          vWidths
        );
      }
      doc.moveDown(1);
    }

    // 5. Detailed Fuel Logs (Teal Fuel Header)
    if (data.fuelLogs.length > 0) {
      ensureSpace(55);
      doc.fillColor("#0F766E").fontSize(11).font("Helvetica-Bold").text(`Fuel Logs (${data.fuelLogs.length})`, 40, doc.y);
      doc.moveDown(0.4);
      const fWidths = [56, 86, 54, 50, 44, 42, 56, 52, 75];
      const drawFuelRow = (cols: string[], isHeader = false) => {
        ensureSpace(19);
        const y = doc.y;
        if (isHeader) doc.rect(40, y - 3, pageWidth, 17).fill("#14B8A6");
        else doc.rect(40, y - 3, pageWidth, 17).stroke("#E2E8F0");
        let x = 44;
        cols.forEach((t, i) => {
          doc
            .fillColor(isHeader ? "#FFFFFF" : "#334155")
            .fontSize(7.2)
            .font(isHeader ? "Helvetica-Bold" : "Helvetica")
            .text(t, x, y + 2, { width: fWidths[i] - 4, ellipsis: true });
          x += fWidths[i];
        });
        doc.y = y + 17;
      };
      drawFuelRow(["Date", "Station", "Odometer", "Distance", "Qty (L)", "Rate", "Economy", "Cost/km", "Total"], true);
      for (const f of data.fuelLogs) {
        const cpk = f.costPerKM !== null && f.costPerKM > 0 ? `${data.currency} ${f.costPerKM.toFixed(1)}` : "—";
        drawFuelRow([
          f.date,
          f.station,
          f.odometer.toLocaleString(),
          f.distance > 0 ? `${Math.round(f.distance).toLocaleString()} km` : "—",
          f.quantity.toFixed(1),
          f.unitPrice.toFixed(0),
          f.economy !== null && f.economy > 0 ? `${f.economy.toFixed(1)} km/L` : "—",
          cpk,
          fmtMoney(f.totalCost),
        ]);
      }
      doc.moveDown(1);
    }

    // 6. Detailed Maintenance Logs (Sky Maintenance Header matching webapp)
    if (data.maintenanceLogs.length > 0) {
      ensureSpace(55);
      doc.fillColor("#0369A1").fontSize(11).font("Helvetica-Bold").text(`Maintenance Logs (${data.maintenanceLogs.length})`, 40, doc.y);
      doc.moveDown(0.4);
      const mWidths = [65, 130, 85, 100, 60, 75];
      const drawMaintRow = (cols: string[], isHeader = false) => {
        ensureSpace(19);
        const y = doc.y;
        if (isHeader) doc.rect(40, y - 3, pageWidth, 17).fill("#0EA5E9");
        else doc.rect(40, y - 3, pageWidth, 17).stroke("#E2E8F0");
        let x = 44;
        cols.forEach((t, i) => {
          doc
            .fillColor(isHeader ? "#FFFFFF" : "#334155")
            .fontSize(7.5)
            .font(isHeader ? "Helvetica-Bold" : "Helvetica")
            .text(t, x, y + 2, { width: mWidths[i] - 4, ellipsis: true });
          x += mWidths[i];
        });
        doc.y = y + 17;
      };
      drawMaintRow(["Date", "Service", "Category", "Workshop", "Odometer", "Cost"], true);
      for (const m of data.maintenanceLogs) {
        drawMaintRow([
          m.date,
          m.title,
          m.category,
          m.provider,
          m.odometer.toLocaleString(),
          fmtMoney(m.cost),
        ]);
      }
    }

    doc.end();
  });
}

export function buildMonthlyReportEmailHtml(data: MonthlyAnalytics, filename: string): string {
  const clientUrl = getRideLedgerClientUrl();
  const logoUrl = getRideLedgerLogoUrl();
  const fmtMoney = (n: number) => `${data.currency} ${Math.round(n).toLocaleString("en-US")}`;

  const statusBadge = `${Math.round(data.totalDistance).toLocaleString()} km Covered`;
  const vehicleNames = data.perVehicle.map((v) => v.name).join(", ");

  const vehicleRows = data.perVehicle
    .map((v) => {
      const odoRange =
        v.initialOdometer !== null && v.finalOdometer !== null
          ? `${v.initialOdometer.toLocaleString()} &rarr; ${v.finalOdometer.toLocaleString()} ${v.unit}`
          : `Current: ${v.currentOdometer.toLocaleString()} ${v.unit}`;
      const distBadge = `${v.distanceCovered.toLocaleString()} ${v.unit}`;
      const avgEcoText = v.avgEconomy > 0 ? `${v.avgEconomy.toFixed(1)} km/L` : "—";
      const avgCpkText = v.avgCostPerKm > 0 ? `${data.currency} ${v.avgCostPerKm.toFixed(1)}/km` : "—";
      const avgDailyText = `${v.avgDailyDistance.toFixed(1)} ${v.unit}/day`;
      return `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; overflow: hidden; margin-bottom: 10px;">
          <tr>
            <td style="padding: 12px 14px; border-bottom: 1px solid #1E293B;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td valign="middle">
                    <div style="font-size: 15px; font-weight: 700; color: #F8FAFC;">${v.name}</div>
                    <div style="font-size: 11px; color: #94A3B8; margin-top: 2px;">${odoRange} &bull; <span style="color: #14B8A6; font-weight: 600;">${distBadge} covered</span></div>
                  </td>
                  <td align="right" valign="middle" style="white-space: nowrap;">
                    <div style="font-size: 15px; font-weight: 700; color: #14B8A6;">${fmtMoney(v.totalSpend)}</div>
                    <div style="font-size: 11px; color: #94A3B8; margin-top: 2px;">${v.liters.toFixed(1)} L fuel</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; background-color: #11151D;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="33%" style="padding-right: 6px;">
                    <div style="font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em;">Avg Daily</div>
                    <div style="font-size: 12px; font-weight: 700; color: #E2E8F0; margin-top: 2px;">${avgDailyText}</div>
                  </td>
                  <td width="34%" style="padding: 0 6px; border-left: 1px solid #262D3D; border-right: 1px solid #262D3D;">
                    <div style="font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em;">Avg Economy</div>
                    <div style="font-size: 12px; font-weight: 700; color: #14B8A6; margin-top: 2px;">${avgEcoText}</div>
                  </td>
                  <td width="33%" align="right" style="padding-left: 6px;">
                    <div style="font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em;">Avg Cost</div>
                    <div style="font-size: 12px; font-weight: 700; color: #38BDF8; margin-top: 2px;">${avgCpkText}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      `;
    })
    .join("");

  const fuelLogRows = data.fuelLogs
    .map((f) => {
      const distText = f.distance > 0 ? `${Math.round(f.distance).toLocaleString()} km` : "—";
      const ecoText = f.economy !== null && f.economy > 0 ? `${f.economy.toFixed(1)} km/L` : "—";
      const cpkText = f.costPerKM !== null && f.costPerKM > 0 ? `${data.currency} ${f.costPerKM.toFixed(1)}/km` : "—";
      return `
        <tr>
          <td style="padding: 8px 12px; border-bottom: 1px solid #262D3D; color: #CBD5E1; font-size: 12px; white-space: nowrap;">${f.date}</td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #262D3D; color: #E2E8F0; font-size: 12px;">
            ${f.station}
            <div style="font-size: 10px; color: #94A3B8; margin-top: 2px;">Odo: ${f.odometer.toLocaleString()} &bull; ${distText}</div>
          </td>
          <td align="right" style="padding: 8px 10px; border-bottom: 1px solid #262D3D; color: #CBD5E1; font-size: 12px; white-space: nowrap;">
            ${f.quantity.toFixed(1)} L
            <div style="font-size: 10px; color: #94A3B8; margin-top: 2px;">${ecoText} &bull; ${cpkText}</div>
          </td>
          <td align="right" style="padding: 8px 12px; border-bottom: 1px solid #262D3D; color: #14B8A6; font-size: 12px; font-weight: 700; white-space: nowrap;">
            ${fmtMoney(f.totalCost)}
          </td>
        </tr>
      `;
    })
    .join("");

  const maintLogRows = data.maintenanceLogs
    .map(
      (m) => `
        <tr>
          <td style="padding: 8px 12px; border-bottom: 1px solid #262D3D; color: #CBD5E1; font-size: 12px; white-space: nowrap;">${m.date}</td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #262D3D; color: #E2E8F0; font-size: 12px;">
            ${m.title}
            <div style="font-size: 10px; color: #94A3B8; margin-top: 1px;">${m.category}</div>
          </td>
          <td align="right" style="padding: 8px 10px; border-bottom: 1px solid #262D3D; color: #94A3B8; font-size: 12px; white-space: nowrap;">
            ${m.odometer.toLocaleString()}
          </td>
          <td align="right" style="padding: 8px 12px; border-bottom: 1px solid #262D3D; color: #0EA5E9; font-size: 12px; font-weight: 700; white-space: nowrap;">
            ${fmtMoney(m.cost)}
          </td>
        </tr>
      `
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin: 0; padding: 24px 12px; background-color: #0B0D11; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #F8FAFC;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; margin: 0 auto; background-color: #151922; border: 1px solid #262D3D; border-radius: 16px; overflow: hidden;">
    <!-- Header -->
    <tr>
      <td style="padding: 22px 24px; border-bottom: 1px solid #262D3D; background-color: #11151D;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td width="52" valign="middle">
              <img src="${logoUrl}" alt="RideLedger" width="42" height="42" style="display: block; border-radius: 10px; border: 1px solid #262D3D;" />
            </td>
            <td valign="middle" style="padding-left: 10px;">
              <div style="font-size: 17px; font-weight: 700; color: #F8FAFC; line-height: 1.2;">RideLedger${vehicleNames ? ` <span style="font-weight: 500; color: #94A3B8; font-size: 14px;">(${vehicleNames})</span>` : ""}</div>
              <div style="font-size: 12px; color: #94A3B8; margin-top: 2px;">${data.monthLabel} Analytic Report</div>
            </td>
            <td align="right" valign="middle">
              <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background-color: rgba(20, 184, 166, 0.14); border: 1px solid rgba(20, 184, 166, 0.35); color: #14B8A6; font-size: 11px; font-weight: 600;">
                ${statusBadge}
              </span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- KPI Summary -->
    <tr>
      <td style="padding: 20px 24px 12px 24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Total Spend</div>
              <div style="font-size: 16px; font-weight: 700; color: #3B82F6; margin-top: 4px;">${fmtMoney(data.totalSpend)}</div>
            </td>
            <td width="2%"></td>
            <td width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Fuel (${data.fuelCount} &bull; ${data.totalLiters.toFixed(0)} L)</div>
              <div style="font-size: 16px; font-weight: 700; color: #14B8A6; margin-top: 4px;">${fmtMoney(data.fuelSpend)}</div>
            </td>
            <td width="2%"></td>
            <td width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Maintenance (${data.maintenanceCount})</div>
              <div style="font-size: 16px; font-weight: 700; color: #0EA5E9; margin-top: 4px;">${fmtMoney(data.maintenanceSpend)}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Fleet Summary -->
    <tr>
      <td style="padding: 8px 24px 8px 24px;">
        <div style="font-size: 12px; font-weight: 600; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">
          Vehicle Summary
        </div>
        ${vehicleRows || `<div style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px 14px; color: #94A3B8; font-size: 12px;">No vehicles found</div>`}
      </td>
    </tr>

    <!-- Fuel Logs Table -->
    <tr>
      <td style="padding: 0 24px 18px 24px;">
        <div style="font-size: 12px; font-weight: 600; color: #14B8A6; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">
          Fuel Logs (${data.fuelLogs.length})
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; overflow: hidden;">
          <tr style="background-color: rgba(20, 184, 166, 0.14);">
            <th align="left" style="padding: 9px 12px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #14B8A6; font-weight: 600;">Date</th>
            <th align="left" style="padding: 9px 10px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #14B8A6; font-weight: 600;">Station</th>
            <th align="right" style="padding: 9px 10px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #14B8A6; font-weight: 600;">Fuel Metrics</th>
            <th align="right" style="padding: 9px 12px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #14B8A6; font-weight: 600;">Total</th>
          </tr>
          ${fuelLogRows || `<tr><td colspan="4" style="padding: 12px 14px; color: #94A3B8; font-size: 12px;">No fuel logs recorded this month</td></tr>`}
        </table>
      </td>
    </tr>

    <!-- Maintenance Logs Table -->
    <tr>
      <td style="padding: 0 24px 18px 24px;">
        <div style="font-size: 12px; font-weight: 600; color: #0EA5E9; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">
          Maintenance Logs (${data.maintenanceLogs.length})
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; overflow: hidden;">
          <tr style="background-color: rgba(14, 165, 233, 0.14);">
            <th align="left" style="padding: 9px 12px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #0EA5E9; font-weight: 600;">Date</th>
            <th align="left" style="padding: 9px 10px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #0EA5E9; font-weight: 600;">Service</th>
            <th align="right" style="padding: 9px 10px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #0EA5E9; font-weight: 600;">Odometer</th>
            <th align="right" style="padding: 9px 12px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #0EA5E9; font-weight: 600;">Cost</th>
          </tr>
          ${maintLogRows || `<tr><td colspan="4" style="padding: 12px 14px; color: #94A3B8; font-size: 12px;">No maintenance logs recorded this month</td></tr>`}
        </table>
      </td>
    </tr>

    <!-- PDF Attachment Callout -->
    <tr>
      <td style="padding: 0 24px 20px 24px;">
        <div style="background-color: rgba(59, 130, 246, 0.08); border: 1px solid rgba(59, 130, 246, 0.25); border-radius: 12px; padding: 12px 14px; font-size: 12px; color: #CBD5E1; line-height: 1.5;">
          <div><strong style="color: #F8FAFC;">Attached PDF Report:</strong> <code style="color: #38BDF8;">${filename}</code></div>
          <div style="margin-top: 4px;">Includes spend distribution, initial/final odometer readings, distance covered (${Math.round(data.totalDistance).toLocaleString()} km), and full refill &amp; service logs.</div>
        </div>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="padding: 14px 24px; border-top: 1px solid #262D3D; background-color: #11151D; font-size: 11px; color: #64748B;">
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

async function recordMonthlyBoundarySnapshots(
  userId: string,
  year: number,
  monthIndex: number
): Promise<void> {
  const vehicles = await Vehicle.find({ userId, isDeleted: false })
    .select("_id currentOdometer")
    .lean();

  const closingDate = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));
  const openingDate = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));

  for (const v of vehicles) {
    const odo = Number(v.currentOdometer || 0);
    if (odo <= 0) continue;

    for (const recordedAt of [closingDate, openingDate]) {
      const exists = await OdometerLog.exists({
        userId,
        vehicleId: v._id,
        source: "cron",
        recordedAt,
        isDeleted: false,
      });
      if (!exists) {
        await OdometerLog.create({
          userId,
          vehicleId: v._id,
          odometer: odo,
          recordedAt,
          source: "cron",
        });
      }
    }
  }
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
    const analytics = await gatherMonthlyAnalytics(targetUser._id.toString(), year, monthIndex);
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
    const uid = user._id.toString();
    await recordMonthlyBoundarySnapshots(uid, year, monthIndex);
    const analytics = await gatherMonthlyAnalytics(uid, year, monthIndex);
    const pdfBuffer = await generateMonthlyReportPdf(analytics);
    const filename = `rideledger-report-${monthKey}.pdf`;
    const html = buildMonthlyReportEmailHtml(analytics, filename);
    const recipient = user.email || defaultTo;
    if (!recipient) continue;

    await sendGmailMessage({
      fromName: "RideLedger Reports",
      to: recipient,
      subject: `RideLedger Monthly Report • ${analytics.monthLabel}`,
      text: `Your ${analytics.monthLabel} RideLedger report is attached (${filename}). Total spend: ${analytics.currency} ${Math.round(analytics.totalSpend).toLocaleString()}.`,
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
