# Shift Ledger Dashboard Redesign Proposal

> Historical proposal, not an approved implementation specification. Card defaults, navigation and behavior need reconciliation with the other proposals and user review; see the [active plan](./V1_IMPLEMENTATION_PLAN.md).

**Date**: 2026-12-02  
**Goal**: Transform dashboard from generic "all-time totals" to **workplace-centric, pay-period-aware, customizable card system**  
**Audience**: Restaurant/service workers with varying technical comfort and data needs  

---

## 🎯 Core Insight

**Problem with Current Dashboard**:
- Shows generic all-time totals → not useful when you have multiple workplaces
- Shows "this week" and "this month" → but users think in pay periods
- One-size-fits-all layout → doesn't reflect how restaurant workers think about their money
- Not workplace-specific → can't answer "how much did I make at Restaurant A vs B this pay period?"

**New Philosophy**:
> Dashboard should answer: **"How am I doing at [this workplace] this [pay period]?"** with optional deeper insights.

**Restaurant Context**:
- Worker might have 2-3 jobs
- Each job has a different pay period (some weekly, some bi-weekly, some monthly)
- Tips vs hourly vary by workplace
- Some workplaces are seasonal or temporary
- Worker wants to know: "Am I on track for this pay period?" and "Should I pick up an extra shift?"

---

## 📋 Proposed Information Architecture

### Three Dashboard Levels (Progressive Disclosure)

#### **Level 1: Quick Glance (Default - Base User)**
*What's displayed immediately when user opens dashboard*

```
┌─────────────────────────────────────────┐
│ Your Overview                      [Customize ⚙️] │
└─────────────────────────────────────────┘

✨ ACTIVE PAY PERIODS (by workplace)
┌──────────────────┐  ┌──────────────────┐
│ Restaurant A     │  │ Coffee Shop      │
│ Pay Period: ...  │  │ Pay Period: ...  │
│                  │  │                  │
│ Hours: 24.5h     │  │ Hours: 8.0h      │
│ This Period: $580│  │ This Period: $95  │
│ 70% Complete ▓▓▓ │  │ 30% Complete ▓░░ │
└──────────────────┘  └──────────────────┘

📊 THIS WEEK AT A GLANCE
├─ Total Hours: 32.5h
├─ Total Earnings: $675 (hourly) + $45 (tips)
└─ Shifts: 5 shifts logged

🏆 QUICK STATS (Optional row)
Avg Hourly Rate: $18.50 | Largest Tip: $12 | Busiest Day: Friday
```

**What This Accomplishes**:
- ✅ Answers "how am I doing this pay period?" immediately
- ✅ Shows workplace breakdown (not just totals)
- ✅ Answers "am I on pace?" with progress bar
- ✅ All relevant info in 2 seconds of scrolling
- ✅ No configuration required

#### **Level 2: Customizable Cards (Flexible - Base/Power Users)**
*User can toggle cards on/off, reorder, choose display options*

**Card Library** (user picks which to show):

1. **Active Pay Periods** (shown by default)
   - One mini-card per active workplace with pay period
   - Shows: workplace, hours, earnings, % complete
   - Click to expand to detailed view
   
2. **Lifetime Stats** (optional)
   - Total hours ever worked
   - Total tips ever received
   - Total earnings (all-time)
   - Useful context but not essential daily

3. **This Month at a Glance** (optional)
   - Calendar month totals
   - Useful for budgeting or monthly reconciliation
   
4. **This Week Breakdown** (optional)
   - Day-by-day breakdown (Mon-Sun)
   - Shows which days were busy
   
5. **Workplace Comparison** (optional)
   - Side-by-side earnings comparison
   - Which workplace is more lucrative right now?
   
6. **Recent Shifts** (optional)
   - Last 5-10 shifts (date, hours, earnings, notes)
   - Quick glance at recent work

7. **Forecasted vs Actual Pay** (optional/power user)
   - If paystubs uploaded: show if on track
   - Green = on pace, Red = need to catch up
   
8. **Goal Progress** (optional/future)
   - If user set weekly/monthly earning goal
   - Show progress toward goal

**Customization Interface**:
```
[Customize Dashboard] button → Modal with:
├─ 🎯 "Customize Your Cards"
├─ [Card Name] ☑️ [Up/Down arrows] [Settings ⚙️]
├─ [Card Name] ☑️ [Up/Down arrows] [Settings ⚙️]
└─ [Reset to Default] [Save]
```

**Power User Settings per Card**:
- Active Pay Periods: Filter by workplace? Show forecast?
- Week Breakdown: Show by day or by workplace?
- Workplace Comparison: Last 4 weeks? Last 12 months?

#### **Level 3: Deep Dive Views (Powerful - Power Users)**
*Linked from dashboard cards, full analysis*

**Accessible from Dashboard**:
1. **Click "Restaurant A" card** → Full pay period view
   - Detailed shift list for that pay period + workplace
   - Forecast vs actual paystub (if exists)
   - Option to edit shifts or update paystub

2. **Click "This Week" card** → Full week analysis
   - Shift-by-shift breakdown
   - Which shifts were most profitable?
   - Performance vs last 4 weeks trend

3. **Click "Workplace Comparison"** → Detailed comparison
   - Multi-week comparison
   - Trend chart (earnings over time per workplace)
   - Which workplace should you focus on?

4. **Settings** (not dashboard but related):
   - Workplace management (add/edit pay periods)
   - Card customization
   - Theme, currency, etc.

---

## 🏗️ Implementation Architecture

### Database/Data Model Additions

**Current**: Shifts with optional workplace
**Needed**: Pay period tracking + workplace pay period linking

```javascript
// Workplace model (enhanced)
{
  id: "uuid",
  name: "Restaurant A",
  payPeriodType: "weekly" | "biweekly" | "monthly",
  payPeriodStartDay: 1, // "1" = 1st of month, "Monday" = weekly on Monday
  roles: [...],
  labels: [...],
  isActive: true,
  createdAt: "...",
  archivedAt: null
}

// Shift model (unchanged)
{
  id: "uuid",
  date: "2026-12-02",
  workplaceId: "uuid",
  startTime: "09:00",
  endTime: "17:00",
  breakMinutes: 30,
  reports: [{label, sales, tips}, ...],
  notes: "...",
  createdAt: "..."
}

// New: PaystubRecord model (for forecasting)
{
  id: "uuid",
  workplaceId: "uuid",
  payPeriodStart: "2026-12-01",
  payPeriodEnd: "2026-12-07",
  forecastedEarnings: {...}, // calculated from shifts
  actualEarnings: {           // user enters from paystub
    hourlyPay: 450.00,
    tips: 125.00,
    other: 0
  },
  status: "pending" | "verified" | "discrepancy",
  uploadedAt: "...",
  verifiedAt: null
}
```

### Dashboard Coordinator Changes

**Current**: `dashboard-coordinator.js` calculates all-time totals + recent shifts

**Enhanced**:
```javascript
// New dashboard modes
DashboardCoordinator.renderDashboard({
  mode: "default" | "customized",
  cards: ["active-pay-periods", "week-glance", "lifetime-stats", ...],
  cardSettings: {
    "active-pay-periods": {
      filterByWorkplace: null,
      showForecast: true
    },
    ...
  }
})

// New calculation methods
getCurrentPayPeriodByWorkplace(workplaceId, shifts)
  → { start, end, hoursWorked, earnings, percentComplete }

getActivePayPeriods(shifts)
  → { workplace, start, end, hours, earnings, % }[]

getWorkplaceBreakdown(shifts, period)
  → { workplace, shifts, hours, sales, tips }[]

getWeekBreakdown(shifts, date)
  → { dayOfWeek, shifts, hours, earnings }[]

getForecastVsActual(workplaceId, payPeriodStart)
  → { forecast: {...}, actual: {...}, onPace: true|false, discrepancy: {...} }
```

### New Files to Create

```
assets/js/
├─ dashboard/
│  ├─ dashboard-cards.js        # Card definitions + render logic
│  ├─ dashboard-calculator.js   # New calculations (pay periods, workplace breakdown)
│  ├─ dashboard-customization.js # Save/load card preferences
│  └─ dashboard-pay-period.js   # Pay period logic (get current, calculate %)
├─ payroll/
│  ├─ paystub-manager.js        # Save/load paystubs
│  └─ paystub-calculator.js     # Forecast vs actual comparison
└─ workplace/
   └─ pay-period-config.js      # Workplace + pay period linking

tests/
├─ dashboard-cards.test.js      # Card calculations
├─ pay-period.test.js           # Pay period logic
└─ paystub-calculator.test.js   # Forecast vs actual
```

---

## 🎨 Visual Layout

### Mobile (320px - base layout)

```
┌───────────────────────────────┐
│ Shift Ledger        [⚙️ Customize] │
├───────────────────────────────┤
│                               │
│  🎯 Active Pay Periods        │
│  ┌──────────────────────────┐ │
│  │ Restaurant A             │ │
│  │ Mon 12/2 - Sun 12/8      │ │
│  │ Hours: 24.5h             │ │
│  │ This Period: $580        │ │
│  │ ████░░░░░░ 70%           │ │
│  └──────────────────────────┘ │
│                               │
│  ┌──────────────────────────┐ │
│  │ Coffee Shop              │ │
│  │ Tue 12/1 - Mon 12/14     │ │
│  │ Hours: 8.0h              │ │
│  │ This Period: $95         │ │
│  │ ██░░░░░░░░ 30%           │ │
│  └──────────────────────────┘ │
│                               │
│  📊 This Week                │
│  Total: $675 + $45 tips      │
│  Shifts: 5                   │
│                               │
│  [View Shifts] [View Paystubs]│
│                               │
└───────────────────────────────┘
```

### Tablet/Desktop (768px+)

```
┌────────────────────────────────────────────────────┐
│ Shift Ledger - Dashboard        [⚙️ Customize]      │
├────────────────────────────────────────────────────┤
│                                                    │
│ 🎯 Active Pay Periods                             │
│ ┌──────────────────────┐  ┌──────────────────────┐│
│ │ Restaurant A         │  │ Coffee Shop          ││
│ │ Mon 12/2 - Sun 12/8  │  │ Tue 12/1 - Mon 12/14 ││
│ │ Hours: 24.5h         │  │ Hours: 8.0h          ││
│ │ Earnings: $580       │  │ Earnings: $95        ││
│ │ ████████░░ 70%       │  │ ██░░░░░░░░ 30%       ││
│ │ [View Details]       │  │ [View Details]       ││
│ └──────────────────────┘  └──────────────────────┘│
│                                                    │
│ 📊 This Week           │  💡 Workplace Comparison│
│ ─────────────────────── │  ─────────────────────│
│ Total: $675 + $45 tips │  Restaurant A: $580    │
│ Shifts: 5              │  Coffee Shop: $95      │
│ Avg Hourly: $18.50     │  [+2 more workplaces]  │
│                        │                        │
│ [View Week Details]    │  [View Comparison]     │
│                                                    │
│ 📋 Recent Shifts                                 │
│ ─────────────────────────────────────────────    │
│ Mon 12/2 | 8h | $200 (Hourly) + $5 (Tips) | ...  │
│ Mon 12/2 | 4h | $20 (Tips only) | Coffee Shop    │
│ Sun 12/1 | 8h | $240 (Hourly) + $20 (Tips) | ... │
│ [View All Shifts]                                │
│                                                    │
└────────────────────────────────────────────────────┘
```

---

## 🔄 Navigation & Information Flow

### Dashboard ↔ Detailed Views

```
Dashboard (Overview)
├─ Click "Restaurant A" card → Pay Period View (Detailed)
│  ├─ Shift list for that period + workplace
│  ├─ Upload/view paystub
│  └─ Forecast vs actual comparison
│
├─ Click "This Week" card → Week Breakdown
│  ├─ Day-by-day breakdown
│  ├─ Performance vs last 4 weeks
│  └─ [Add Shift] [View All]
│
├─ Click "Workplace Comparison" → Full Comparison
│  ├─ All workplaces side-by-side
│  ├─ Trend charts (4 weeks, 12 weeks, etc.)
│  └─ Which workplace is most profitable?
│
└─ [Customize] button → Customization Dialog
   ├─ Card selection
   ├─ Card ordering
   ├─ Card-specific settings
   └─ Save preferences
```

### New "Work" Tab
*Currently called "Shifts" or "Previous Shifts"*

**Work Tab** shows:
- Shift history/logs (not duplicating dashboard recent)
- Filter by: date, workplace, pay period
- Sort by: date, hours, earnings
- Quick actions: Edit, Delete, Duplicate
- Add new shift button

**NOT on Work tab** (belong in Dashboard/Settings):
- Workplace management → goes to Settings
- Dashboard cards → stays on Dashboard
- Pay period config → goes to Settings

### New "Pay" Tab
*New, specifically for paystubs and forecasting*

**Pay Tab** shows:
- All paystubs (past + current pay periods)
- Forecast vs actual comparison
- Upload paystub functionality
- Download/export capabilities
- Timeline view (see which pay periods have paystubs)

**NOT on Pay tab** (belong in Dashboard/Settings):
- Earnings data → that's Dashboard
- Workplace creation → that's Settings

### Settings Tab (Enhanced)

**Settings** contains:
- Theme, currency, language
- Workplace management (CRUD)
- Pay period config per workplace
- Dashboard customization (or link to it)
- Advanced options (undo depth, offline mode)
- Export/import backup
- Clear data, etc.

---

## 🎯 Modular Statistics (Restaurant-Specific)

### Base User (Out of Box)
No configuration needed. Shows:

1. **Active Pay Periods** (by workplace) - most useful for restaurant work
2. **This Week at a Glance** - standard reference period
3. **Quick Stats** row - context (avg hourly, latest tips, busiest day)
4. **Recent Shifts** - what did I do recently?

### Power User (Unlocked by Customization)
Choose from:

5. **Lifetime Stats** - career totals
6. **This Month** - calendar month view
7. **Week Breakdown** - day-by-day analysis
8. **Workplace Comparison** - which gig pays better?
9. **Forecast vs Actual** - paystub reconciliation
10. **Trend Charts** - are you earning more over time?
11. **Goal Tracking** - progress toward target earnings
12. **Busiest Times** - when do you typically work?

### No Configuration Required
**Philosophy**: Don't make a 50-year-old waiter configure 20 things to see useful data.

- Default cards are based on what most restaurant workers want
- Customization is optional (not required)
- Advanced features are discoverable (not hidden)
- Each card is self-explanatory (no jargon)

---

## 📊 Key Calculations

### Pay Period Current Status
```javascript
function getCurrentPayPeriodForWorkplace(workplace, shifts) {
  // Given workplace pay period config (weekly/biweekly/monthly)
  // Calculate: start date, end date, days remaining, % complete
  
  const today = new Date();
  const { start, end } = calculatePayPeriodBounds(workplace, today);
  const totalDays = daysBetween(start, end);
  const daysElapsed = daysBetween(start, today);
  const percentComplete = (daysElapsed / totalDays) * 100;
  
  const shiftsInPeriod = shifts.filter(s => 
    s.date >= start && s.date <= end && s.workplaceId === workplace.id
  );
  
  const earnings = summarizeShifts(shiftsInPeriod);
  
  return { start, end, percentComplete, shiftsInPeriod, earnings };
}
```

### Forecast vs Actual
```javascript
function getForecastVsActual(workplace, payPeriodStart, shifts, paystub) {
  const period = calculatePayPeriodBounds(workplace, payPeriodStart);
  const shiftsInPeriod = shifts.filter(...);
  
  const forecast = {
    hours: calculateHours(shiftsInPeriod),
    hourlyEarnings: calculateHourlyTotal(shiftsInPeriod),
    tips: calculateTips(shiftsInPeriod),
    total: calculateTotal(shiftsInPeriod)
  };
  
  const actual = paystub?.actual || null; // User entered or null
  
  if (!actual) {
    return { forecast, actual: null, status: "pending" };
  }
  
  const discrepancy = {
    hourlyDiff: forecast.hourlyEarnings - actual.hourlyPay,
    tipsDiff: forecast.tips - actual.tips,
    totalDiff: forecast.total - actual.total,
    percentOff: (discrepancy.total / forecast.total) * 100
  };
  
  return {
    forecast,
    actual,
    discrepancy,
    status: Math.abs(discrepancy.totalDiff) < 5 ? "match" : "discrepancy",
    onPace: forecast.total >= (expectedForPeriodLength) ? "ahead" : "on-pace" : "behind"
  };
}
```

---

## 🏆 Success Criteria

**For Base Users** (90% of users):
- ✅ Open dashboard, immediately see "how much did I earn this pay period?" per workplace
- ✅ See if they're on pace for typical earnings
- ✅ No customization needed to get value
- ✅ Learn dashboard in 30 seconds

**For Power Users** (10% of users):
- ✅ Customize dashboard to match their workflow
- ✅ Access detailed analysis (trends, comparisons, forecasts)
- ✅ Reorder cards to match priorities
- ✅ No feature is blocked by skill level (progressive disclosure)

**General**:
- ✅ Workplace-centric (not generic all-time totals)
- ✅ Pay-period-aware (not calendar month)
- ✅ Modular and customizable (not rigid)
- ✅ Restaurant-specific (not generic app)
- ✅ Works with 1 or 10 workplaces
- ✅ Responsive on all screen sizes
- ✅ Accessible (keyboard, screen reader, contrast)

---

## 📅 Timeline & Phases

### Phase 5A: Dashboard Redesign (3 days)
**Goal**: Implement new dashboard structure + pay period awareness

**Deliverables**:
- [ ] Pay period configuration per workplace
- [ ] Pay period calculation logic
- [ ] New dashboard cards (5 default)
- [ ] Customization UI (save/load preferences)
- [ ] Work tab refactor (shift history)
- [ ] Tests for new calculations

### Phase 5B: Pay Tab + Paystub Tracking (2 days)
**Goal**: Paystub upload, forecast vs actual comparison

**Deliverables**:
- [ ] Paystub model + storage
- [ ] Upload/edit paystub UI
- [ ] Forecast vs actual calculation
- [ ] Pay tab with paystub history
- [ ] Tests

### Phase 6: Dashboard Power User Cards (2 days)
**Goal**: Additional cards for advanced users (optional)

**Deliverables**:
- [ ] Lifetime stats card
- [ ] Workplace comparison card
- [ ] Trend charts (optional)
- [ ] Goal tracking (future/optional)

---

## 🚀 Next Steps

**To Approve This Design**:
1. Does the information architecture (3 levels) make sense?
2. Are the default cards right for base users?
3. Should "Work" and "Pay" tabs exist, or consolidate?
4. Any must-have statistics missing?

**To Implement**:
1. Create `dashboard-cards.js` (card definitions)
2. Create `pay-period-config.js` (workplace pay period logic)
3. Create `dashboard-calculator.js` (new calculations)
4. Update `index.html` (new layout + customization dialog)
5. Update `script.js` (wire up events)
6. Create tests
7. Verify all existing tests still pass

---

**Status**: Proposal ready for review  
**Author**: Copilot AI + You  
**Next Decision**: Approve design or iterate?
