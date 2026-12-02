# Storage Architecture & Ownership Model

**Documented:** 2026-12-02  
**Scope:** Shift Ledger v1.0  
**Last Verified:** Node suite 250 tests passing (latest full run)

## Storage Keys & Ownership

### Primary Data Stores

| Key | Owner | Type | Contents | Persistence |
|-----|-------|------|----------|-------------|
| `shift-ledger-shifts-v1` | `ShiftLoading`, `ShiftRepository` | JSON array | All shift records | Persist before commit |
| `shift-ledger-shifts-v1-draft` | `ShiftDraftRepository` | JSON object | Current unfinished shift entry state | Save on change |
| `shift-ledger-settings-v1` | `AppSettings` | JSON object | App settings (theme, currency, etc.) | Persist before commit |
| `shift-ledger-workplaces-v1` | `Workplaces` | JSON object | Workplace, role, and pay-period config | Persist before commit |
| `shift-ledger-workplaces-v1-recovery` | `Workplaces` (recovery) | JSON (raw, unreadable) | Corrupt workplace data backup | Created on failure |
| `shift-ledger-shifts-v1-recovery` | `ShiftLoading` (recovery) | JSON (raw, unreadable) | Corrupt shift data backup | Created on failure |

### Legacy Format Keys (Migration Support)

| Key | Purpose | Status |
|-----|---------|--------|
| `shift-ledger-shifts-v1-pre-workplaces` | Pre-workplace JSON format | Migrated, preserved |
| `shift-ledger-shifts-v1-pre-flexible-reports` | Pre-flexible-reports format | Migrated, preserved |

## Write Order & Atomicity

### Key Principle: **Persist-Before-Publish**

All writes follow a staged transaction model to ensure data safety:

```
1. Stage write (verify content, don't touch storage)
2. PERSIST to storage (write, throw on error)
3. Publish state (notify listeners only on success)
4. Abort on failure (restore pre-write state, leave storage untouched)
```

### Write Sequence for Multi-Store Operations

**Backup Restore with Workplaces:**
```
Phase 1: Preserve unreadable workplaces
  → If stored workplace data is unreadable
  → Copy original to workplaces-v1-recovery before any change
  
Phase 2: Write workplaces
  → Persist normalizedWorkplaces to shift-ledger-workplaces-v1
  
Phase 3: Write shifts
  → Persist shifts to shift-ledger-shifts-v1
  
Phase 4: Clear block
  → Set workplacesWriteBlocked = false
  
On Phase 2/3 failure:
  → Rollback: Restore original workplaces from storage
  → Keep recovery copy
  → Block further writes if rollback fails
```

**Shift Save:**
```
1. Stage action in ShiftStore (validation)
2. Persist proposed shifts to storage
   → Write to key: shift-ledger-shifts-v1
   → Throw on error (do not modify state)
3. Commit transaction
   → Update in-memory store state
   → Notify listeners
```

**Workplace Save:**
```
1. Validate data
2. Create recovery copy if old data exists
3. Persist to shift-ledger-workplaces-v1
4. Publish changes
5. On persist failure:
   → Original remains in storage
   → No state change published
   → Exception thrown to caller
```

## State & Store Separation

### State Locations

| State | Location | Lifetime | Scope |
|-------|----------|----------|-------|
| Shift records | Storage + In-memory store | Persistent | Global |
| Workplace config | Storage + In-memory module | Persistent | Global |
| App settings | Storage + In-memory module | Persistent | Global |
| Active draft | Storage + In-memory session | Current entry | Current browser tab |
| Undo/redo history | In-memory store only | Session | Global |
| Form validation UI | DOM + In-memory values | Form edit | Form instance |
| Dashboard UI state | DOM cached data | View | Current view |

### Repositories (Boundaries)

**ShiftRepository:**
- **Responsibility:** Shift persistence and undo/redo
- **Storage:** `shift-ledger-shifts-v1`
- **Recovery:** `shift-ledger-shifts-v1-recovery`
- **Atomicity:** Staged commit/abort
- **Validation:** Strict on load, permissive on edit
- **Methods:**
  - `persist(action, write?)` - Stage, write, commit
  - `restore()` - Reload from storage
  - `undo()` - Previous state
  - `redo()` - Next state

**ShiftDraftRepository:**
- **Responsibility:** Unfinished shift entry state
- **Storage:** `shift-ledger-shifts-v1-draft`
- **Atomicity:** Simple JSON replace (no staging)
- **Lifetime:** Current entry session
- **Methods:**
  - `save(draft)` - Synchronous write
  - `load()` - Retrieve or return empty
  - `clear()` - Remove draft after save

**WorkplaceRepository (Workplaces module):**
- **Responsibility:** Workplace, role, pay-period config
- **Storage:** `shift-ledger-workplaces-v1`
- **Recovery:** `shift-ledger-workplaces-v1-recovery`
- **Validation:** Name/role uniqueness, pay-period bounds
- **Methods:**
  - `load()` - Load with recovery if corrupt
  - `save(data)` - Persist with recovery copy
  - `addWorkplace(name)`
  - `renameWorkplace(id, name)`
  - `deleteWorkplace(id)` - Blocks if shifts use it

**SettingsRepository (AppSettings module):**
- **Responsibility:** App settings (theme, currency, dashboard prefs)
- **Storage:** `shift-ledger-settings-v1`
- **Atomicity:** Staged commit
- **Methods:**
  - `load()` - Load and normalize invalid values
  - `save(settings)` - Persist after validation
  - `get data()` - Current settings

## Recovery & Failure Handling

### Corrupt Data Detection

```javascript
// ShiftLoading
if (hasUnsafeJsonNumbers(raw)) {
  // Unsafe numbers (-0, Infinity, NaN) detected
  writeBlocked = true;
  notice = "Saved shifts contain unsafe data..."
}

// Workplaces
if (!Array.isArray(data.workplaces)) {
  // Invalid structure
  recovery = storage.getItem(STORAGE_KEY) // Preserve original
  workplacesWriteBlocked = true
}
```

### Recovery Boundaries

**Persist-Before-Publish:**
- If write throws → transaction aborts, state unchanged
- Storage retains last valid version
- No partial writes (single key per operation)

**Recovery Copies:**
- Created BEFORE modifying unreadable data
- Stored in separate `*-recovery` keys
- Preserved until data is successfully replaced
- Not auto-deleted (manual review recommended)

**Migration Backups:**
- Pre-flexible-reports format saved before migration
- Pre-workplaces format saved before conversion
- Used as fallback if new format is unreadable

### Failure Scenarios

**Scenario 1: Storage Write Fails**
```
Expected: Exception thrown
Result: 
  - In-memory state unchanged
  - Storage unchanged
  - User sees error message
  - Can retry with same data
```

**Scenario 2: Corrupt Data on Load**
```
Expected: Preservation, not deletion
Result:
  - Original bytes copied to recovery key
  - writeBlocked = true (new writes disabled)
  - UI shows warning
  - User must import valid backup to unblock
```

**Scenario 3: Unreadable Workplaces During Restore**
```
Expected: Safe rollback
Result:
  - Original workplaces copied to recovery
  - New workplaces written to storage
  - Shifts written to storage
  - If shift write fails: rollback workplaces from storage
  - If rollback fails: workplacesWriteBlocked = true
```

**Scenario 4: Offline / Quota Exceeded**
```
Expected: Clear error, safe state
Result:
  - Write throws `QuotaExceededError` or network error
  - Transaction aborts
  - User can retry (storage unchanged)
  - No silent loss of data
```

## Data Types & Boundaries

### Shift Record (shift-ledger-shifts-v1)

```javascript
{
  id: number,                           // Unique, deduplicated on load
  date: "YYYY-MM-DD",                   // Required
  mealPeriod?: "Breakfast|Lunch|Dinner|Other",
  job?: string,                         // Historical job name
  workplace?: string,                   // Workplace ID (new)
  role?: string,                        // Role ID (new)
  clockIn: "HH:MM" | "",                // 24-hour clock
  clockOut: "HH:MM" | "",               // 24-hour clock, can cross midnight
  breakStart: "HH:MM" | "",             // Optional break
  breakEnd: "HH:MM" | "",               // Optional break
  
  // Reports (flexible array or legacy top-level)
  reports?: [{                          // Current format
    label: "Lunch" | "Dinner" | ...,
    coverage: "whole" | "part",
    foodSales?: number,
    bawSales?: number,
    ... (report fields)
  }],
  
  // Legacy single-shift fields (preserved)
  foodSales?: number | undefined,       // undefined ≠ 0
  bawSales?: number | undefined,
  ... (legacy report fields)
  noSales?: boolean,                    // Flag: no sales report
  noTips?: boolean,                     // Flag: no tips report
  
  workedPeriods?: ["Breakfast", "Lunch"],  // New: flexible shift labels
  notes?: string,
  incomplete?: boolean,                 // Flag: missing required fields
  legacyDouble?: boolean,               // Flag: legacy combined double
}
```

### Workplace Record (shift-ledger-workplaces-v1)

```javascript
{
  version: number,
  setupDismissed: boolean,
  workplaces: [{
    id: string,                         // Unique
    name: string,                       // Unique among active
    archived: boolean,
    roles: [{
      id: string,
      name: string,                     // Unique within workplace
      archived: boolean,
    }],
    capabilities?: {                    // Report types available
      foodSales?: boolean,
      bawSales?: boolean,
      liquorSales?: boolean,
      naBevSales?: boolean,
      additionalSales?: boolean,
      ccTips?: boolean,
      cashTips?: boolean,
      autoGratuity?: boolean,
      tipOutReceived?: boolean,
    },
    hourlyWages?: {                     // Pay tracking
      "role-id": {
        amount: number,
        setAt: "YYYY-MM-DD",
      }
    },
    payPeriod?: {                       // Pay period anchor
      type: "weekly" | "biweekly" | "semimonthly" | "monthly",
      anchorDate: "YYYY-MM-DD",
      ... (period-specific fields)
    },
    templates?: [{ ... }],              // Role templates
  }],
  
  // Legacy fields (migrated)
  reportingMode?: "flexible" | "double",   // Now per-workplace
}
```

### Settings Record (shift-ledger-settings-v1)

```javascript
{
  version: number,
  theme: "light" | "dark" | "system",
  currency: "USD" | "GBP" | ...,
  dashboard?: {                         // Customization
    sections?: ["totals", "recent", ...],
    stats?: ["sales", "tips", "hours", ...],
    timeRange?: "week" | "month",
  },
  showZeroValues?: boolean,
  defaultMealPeriod?: "Breakfast" | "Lunch" | "Dinner" | ...,
}
```

### Draft Record (shift-ledger-shifts-v1-draft)

```javascript
{
  savedAt: "ISO-timestamp",
  position?: {                          // Guided mode position
    stepId: string,
    stepIndex?: number,
    reviewMode: boolean,
  },
  formState?: {                         // Form input values
    date: string,
    clockIn: string,
    ... (all form field values)
  },
  reportEntry?: {                       // Add-report dialog state
    reportIndex?: number,
    values: {                           // Form input values for adding report
      "add-report-label": string,
      ... (all add-report field values)
    },
  },
  savedShiftId?: string | number,       // If editing existing shift
}
```

## Write Path Verification

### Synchronous Write Path (Node tests verify)

```
App Action
  ↓
ShiftStore.stage(action)
  ├─ Validate action
  ├─ Apply reducer
  └─ Create Transaction { nextState, abort, commit }
  ↓
Transaction.getProposedShifts()
  ↓
ShiftStorage.write(key, shifts)  ← **WRITE TO STORAGE**
  ├─ Throws on error (transaction.abort() called)
  └─ Success
  ↓
Transaction.commit()
  └─ Update store state
  └─ Notify listeners
```

### Async Adapter Path (storage/adapter.js)

- Coordinates sync backend with async localStorage
- Maintains same atomicity guarantees
- Used by PWA; not in critical path for Node tests

## Missing vs. Zero vs. Empty

### Critical Distinction Preserved

| Value | JSON | Storage | Meaning |
|-------|------|---------|---------|
| `undefined` | omitted | key absent | Never set / unknown |
| `null` | `null` | `"null"` | Explicitly set to null |
| `0` | `0` | `"0"` | Zero amount / no break |
| `""` | `""` | `'""'` | Empty string (no job, no notes) |
| `false` | `false` | `"false"` | Explicit no (no report, not incomplete) |

### Legacy Report Handling

**Scenario:** Shift without sales report
```
// Don't use: { foodSales: 0 }  ← Looks like zero dollars
// Don't use: { }  ← Loses information

// Use: { noSales: true } or report with { noSales: true }
// Or: flexible reports array without sales report
```

## Known Limitations & Future Work

1. **Single localStorage origin:** Direct-file startup and hosted versions share storage
   - Risk: accidental data merge if both run on same device
   - Mitigation: different storage namespaces per deployment mode

2. **No app-wide centralized store:** Settings, workplaces, shifts have separate repositories
   - Current design: intentional separation for modularity
   - Future: consider single store if complexity increases

3. **No live async adapter:** Synchronous localStorage with optional adapter layer
   - Current design: sync for simplicity and undo/redo
   - Limitation: cannot support cloud sync without redesign

4. **No automatic migration UI:** Users must import backup to migrate formats
   - Current design: preserve backward compatibility
   - Limitation: may confuse users with legacy formats

## Verification Summary

✓ Persist-before-publish verified in 10+ tests  
✓ Storage keys and ownership documented  
✓ Recovery boundaries tested (failure scenarios)  
✓ Write order enforced in backup-restore (9 tests)  
✓ Transaction atomicity verified (staged commit)  
✓ Corrupt data handling tested (preserved, not deleted)  
✓ Missing vs. zero vs. empty distinction preserved  

**Gate Status:** ✓ DOCUMENTED - Ready for code review and optimization
