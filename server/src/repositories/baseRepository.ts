import mongoose, { Model, FilterQuery, UpdateQuery } from "mongoose";
import _ from "lodash";

export interface MonthlyChartItem {
  key: string;
  year: number;
  month: number;
  label: string;
  fullLabel: string;
  total: number;
  count: number;
}

export interface MonthlyChartResult {
  months: MonthlyChartItem[];
  avgMonthlyCost: number;
  maxSpend: number;
  pagination: {
    page: number;
    limit: number;
    totalMonths: number;
    totalPages: number;
    hasPrev: boolean;
    hasNext: boolean;
    rangeLabel: string;
  };
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const buildMonthDateFilter = (month?: string): Record<string, Date> | undefined => {
  if (!month) return undefined;

  if (month === "this_month") {
    const now = new Date();
    return {
      $gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
      $lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
    };
  }

  if (month === "last_3_months") {
    const now = new Date();
    return {
      $gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1)),
      $lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
    };
  }

  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  return {
    $gte: new Date(Date.UTC(year, monthIndex, 1)),
    $lt: new Date(Date.UTC(year, monthIndex + 1, 1)),
  };
};

export const aggregateMonthlyExpenses = async <T extends { _id: unknown }>(
  model: Model<T>,
  userId: string,
  vehicleId: string,
  costField: string,
  page: number,
  limit: number
): Promise<MonthlyChartResult> => {
  const match = {
    userId: new mongoose.Types.ObjectId(userId),
    vehicleId: new mongoose.Types.ObjectId(vehicleId),
    isDeleted: false,
  };

  const monthlyRows = await model.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          year: { $year: "$date" },
          month: { $month: "$date" },
        },
        total: { $sum: { $ifNull: [`$${costField}`, 0] } },
        count: { $sum: 1 },
      },
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
  ]);

  if (_.isEmpty(monthlyRows)) {
    return {
      months: [],
      avgMonthlyCost: 0,
      maxSpend: 1,
      pagination: {
        page: 1,
        limit,
        totalMonths: 0,
        totalPages: 1,
        hasPrev: false,
        hasNext: false,
        rangeLabel: "",
      },
    };
  }

  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const earliestYear = monthlyRows[0]._id.year;
  const earliestMonth = monthlyRows[0]._id.month;

  const totalMonths = Math.max(1, (currentYear - earliestYear) * 12 + (currentMonth - earliestMonth) + 1);
  const totalPages = Math.ceil(totalMonths / limit);
  const safePage = Math.min(page, totalPages);

  const completedRows = _.reject(
    monthlyRows,
    (r) => r._id.year === currentYear && r._id.month === currentMonth
  );
  const completedMonths = Math.max(0, totalMonths - 1);
  const totalCompletedSpend = _.sumBy(completedRows, "total");
  const avgMonthlyCost = completedMonths > 0 ? Math.round(totalCompletedSpend / completedMonths) : 0;

  const rowMap = _.keyBy(
    monthlyRows,
    (r) => `${r._id.year}-${String(r._id.month).padStart(2, "0")}`
  );

  const endOffset = (safePage - 1) * limit;
  const startOffset = Math.min(totalMonths - 1, endOffset + limit - 1);

  const months: MonthlyChartItem[] = [];
  for (let i = startOffset; i >= endOffset; i--) {
    const d = new Date(Date.UTC(currentYear, currentMonth - 1 - i, 1));
    const year = d.getUTCFullYear();
    const monthNum = d.getUTCMonth() + 1;
    const key = `${year}-${String(monthNum).padStart(2, "0")}`;
    const label = MONTH_NAMES[d.getUTCMonth()];
    const fullLabel = `${label} '${String(year).slice(-2)}`;
    const entry = _.get(rowMap, key);

    months.push({
      key,
      year,
      month: monthNum,
      label,
      fullLabel,
      total: _.round(_.get(entry, "total", 0), 2),
      count: _.get(entry, "count", 0),
    });
  }

  const maxSpend = _.get(_.maxBy(months, "total"), "total", 0) || 1;
  const rangeLabel =
    months.length > 1
      ? `${months[0].fullLabel} – ${months[months.length - 1].fullLabel}`
      : _.get(months, "[0].fullLabel", "");

  return {
    months,
    avgMonthlyCost,
    maxSpend,
    pagination: {
      page: safePage,
      limit,
      totalMonths,
      totalPages,
      hasPrev: safePage < totalPages,
      hasNext: safePage > 1,
      rangeLabel,
    },
  };
};

export interface PaginationOptions {
  page?: number;
  limit?: number;
  sort?: Record<string, 1 | -1>;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const createBaseRepository = <T extends { _id: unknown }>(model: Model<T>) => {
  return {
    create: async (data: Partial<T>): Promise<T> => {
      return await model.create(data as unknown as T);
    },

    findById: async (id: string, includeDeleted = false): Promise<T | null> => {
      const filter = { _id: id, ...(includeDeleted ? {} : { isDeleted: false }) } as unknown as FilterQuery<T>;
      return await model.findOne(filter);
    },

    findOne: async (filter: FilterQuery<T>, includeDeleted = false): Promise<T | null> => {
      const finalFilter = { ...filter, ...(includeDeleted ? {} : { isDeleted: false }) };
      return await model.findOne(finalFilter);
    },

    find: async (filter: FilterQuery<T>, includeDeleted = false): Promise<T[]> => {
      const finalFilter = { ...filter, ...(includeDeleted ? {} : { isDeleted: false }) };
      return await model.find(finalFilter).sort({ createdAt: -1 });
    },

    findPaginated: async (filter: FilterQuery<T>, options: PaginationOptions = {}, includeDeleted = false): Promise<PaginatedResult<T>> => {
      const page = Math.max(1, options.page || 1);
      const limit = Math.max(1, Math.min(100, options.limit || 20));
      const skip = (page - 1) * limit;
      const sort = options.sort || { createdAt: -1 };

      const finalFilter = { ...filter, ...(includeDeleted ? {} : { isDeleted: false }) };

      const [data, total] = await Promise.all([
        model.find(finalFilter).sort(sort).skip(skip).limit(limit),
        model.countDocuments(finalFilter),
      ]);

      return {
        data,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      };
    },

    update: async (id: string, updateData: UpdateQuery<T>): Promise<T | null> => {
      return await model.findOneAndUpdate(
        { _id: id, isDeleted: false } as unknown as FilterQuery<T>,
        { ...updateData, $inc: { version: 1 } },
        { new: true, runValidators: true }
      );
    },

    softDelete: async (id: string, deletedByUserId?: string): Promise<T | null> => {
      return await model.findOneAndUpdate(
        { _id: id, isDeleted: false } as unknown as FilterQuery<T>,
        {
          $set: {
            isDeleted: true,
            deletedAt: new Date(),
            deletedBy: deletedByUserId || null,
          },
        },
        { new: true }
      );
    },
  };
};
