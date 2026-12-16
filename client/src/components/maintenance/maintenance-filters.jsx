"use client";

import React from "react";
import { Search, SlidersHorizontal, ArrowUp, ArrowDown, Tag, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MonthFilterPopover } from "@/components/common/month-filter-popover";
import { MAINTENANCE_CATEGORIES } from "@/constants/maintenance";

export function MaintenanceFilters({
  searchQuery,
  onSearchChange,
  selectedCategory = "all",
  onCategoryChange,
  monthFilter = "",
  onMonthChange,
  sortField = "date",
  onSortFieldChange,
  sortOrder = "desc",
  onSortOrderChange,
}) {
  const isDateSort = sortField === "date";
  const descLabel = isDateSort ? "Newest First" : "High to Low";
  const ascLabel = isDateSort ? "Oldest First" : "Low to High";

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between rounded-2xl border border-border bg-card p-3.5 sm:p-4">
      <div className="relative flex-1 lg:max-w-sm">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search service title, workshop or notes..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10 pr-9 bg-background border-border rounded-xl"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
        {/* Category Filter */}
        <Select value={selectedCategory} onValueChange={onCategoryChange}>
          <SelectTrigger className="w-full sm:w-44 bg-background border-border rounded-xl text-xs">
            <div className="flex items-center gap-1.5 truncate">
              <Tag className="h-3.5 w-3.5 text-sky-500 shrink-0" />
              <SelectValue placeholder="Category" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {MAINTENANCE_CATEGORIES.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>
                {cat.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Month Filter */}
        <MonthFilterPopover
          value={monthFilter}
          onChange={onMonthChange}
          iconClassName="text-sky-500"
          triggerClassName="w-full sm:w-36"
          popoverAlignClassName="right-0 sm:left-0 sm:right-auto"
        />

        {/* Sort Field */}
        <Select value={sortField} onValueChange={onSortFieldChange}>
          <SelectTrigger className="w-full sm:w-36 bg-background border-border rounded-xl text-xs">
            <div className="flex items-center gap-1.5 truncate">
              <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <SelectValue placeholder="Sort By" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Date</SelectItem>
            <SelectItem value="cost">Cost (PKR)</SelectItem>
            <SelectItem value="odometer">Odometer (km)</SelectItem>
          </SelectContent>
        </Select>

        {/* Sort Order */}
        <Select value={sortOrder} onValueChange={onSortOrderChange}>
          <SelectTrigger className="w-full sm:w-36 bg-background border-border rounded-xl text-xs">
            <div className="flex items-center gap-1.5 truncate">
              {sortOrder === "asc" ? (
                <ArrowUp className="h-3.5 w-3.5 text-primary shrink-0" />
              ) : (
                <ArrowDown className="h-3.5 w-3.5 text-primary shrink-0" />
              )}
              <SelectValue placeholder="Order" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">{descLabel}</SelectItem>
            <SelectItem value="asc">{ascLabel}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
