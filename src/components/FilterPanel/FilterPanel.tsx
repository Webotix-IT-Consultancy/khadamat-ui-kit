import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  Autocomplete,
  TextField,
  Box,
  styled
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import pickerCalendarSx, { pickerPopperProps } from '../InputElements/pickerCalendarSx';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import './FilterPanel.css';
import Button from '../Button/Button';
import { useTranslation } from 'react-i18next';
import useExclusivePicker from '../../hooks/useExclusivePicker';
import { isFilterValueSet } from '../../utils/filterCount';
import usePickerLocale from '../../hooks/usePickerLocale';
import useTypedDateValue from '../../hooks/useTypedDateValue';

// Extend dayjs to support custom formats like DD/MM/YYYY
dayjs.extend(customParseFormat);

/** The panel's own date strings, DD/MM/YYYY (callers convert at the boundary). */
const parsePanelDate = (value: string) => dayjs(value, 'DD/MM/YYYY');
const formatPanelDate = (date: Dayjs) => date.format('DD/MM/YYYY');

export type FilterMode = 'transaction' | 'request' | 'customer' | 'feedback' | 'enquiry';

export interface FilterOption {
  label: string;
  value: string;
}

/**
 * A caller-defined filter dropdown. Use these via the `fields` prop when a module's
 * filters should be driven by its own table columns rather than by one of the
 * hardcoded `mode` layouts below.
 */
export interface FilterFieldConfig {
  /** Key written into the applied FilterValues, e.g. 'status'. */
  key: string;
  label: string;
  /** Column values to offer. Include an "All" entry with value '' if you want one. */
  options: FilterOption[];
  placeholder?: string;
  /**
   * Show the field only while this returns true, evaluated against the panel's CURRENT
   * (unapplied) values — so a field that depends on another appears the moment that other
   * field is changed, not after Apply. A hidden field is sent as '' on Apply.
   */
  visibleWhen?: (values: FilterValues) => boolean;
}

interface FilterPanelProps {
  onClose: () => void;
  onApply: (filters: FilterValues) => void;
  mode?: FilterMode;
  /**
   * Caller-defined dropdowns, rendered under the From/To date range instead of a
   * `mode` layout. Prefer this for new modules: `mode` hardcodes each module's
   * options inside this package, which does not scale and cannot reflect live data.
   * When `fields` is set, `mode` is ignored.
   */
  fields?: FilterFieldConfig[];
  /**
   * Supervisor choices for `mode="enquiry"`. Sourced from the Employee Master by
   * the caller, since this package has no data layer. An "Unassigned" entry is
   * prepended automatically.
   */
  supervisorOptions?: FilterOption[];
  /** Seeds the form so a reopened panel shows the filters already in effect. */
  initialValues?: Partial<FilterValues>;
  /** Overrides the From/To date labels, e.g. "Start Date From". */
  dateLabels?: { from?: string; to?: string };
  /**
   * KP1-I78: the From/To range filters records that ALREADY EXIST, so by default
   * nothing after today can be picked — a future range can only ever return an empty
   * table.
   *
   * Opt out when the range targets a date that legitimately looks forward. Today that
   * is exactly one caller: the admin Contract list filters on `startDate`, and a
   * contract can be created now to start next month.
   */
  allowFutureDates?: boolean;
}

export interface FilterValues {
  /** Keys supplied via `fields` land here alongside the built-in ones. */
  [key: string]: string | undefined;
  fromDate: string;
  toDate: string;
  projectService?: string;
  transactionType?: string;
  paymentMode?: string;
  // Request specific fields
  status?: string;
  contract?: string;
  preferredDate?: string;
  preferredTime?: string;
  // Customer specific fields
  customerType?: string;
  customerStatus?: string;
  // Feedback specific fields
  feedback?: string;
  // Enquiry specific fields
  supervisor?: string;
  enquiryType?: string;
}

// Styled MUI components to match the project's theme.
// KP1-I75: 52px/16px fields made the panel taller than the viewport; 44px/14px keeps
// them readable while the whole set fits without stretching.
const StyledTextField = styled(TextField)({
  '& .MuiOutlinedInput-root': {
    height: '44px',
    borderRadius: '10px',
    fontFamily: "'Poppins', sans-serif",
    fontSize: '14px',
    backgroundColor: '#FFF',
    '& fieldset': {
      borderColor: 'hsl(var(--primary))',
      borderWidth: '2px',
    },
    '&:hover fieldset': {
      borderColor: 'hsl(var(--primary))',
    },
    '&.Mui-focused fieldset': {
      borderColor: 'hsl(var(--primary))',
    },
  },
  '& .MuiInputBase-input::placeholder': {
    color: '#000',
    opacity: 1,
  },
});

/*
 * The pickers' `textField` SLOT must be a component defined ONCE, here — never an inline
 * `(params) => <StyledTextField …/>` in the JSX.
 *
 * A slot is rendered as a component TYPE. An inline arrow is a new type on every render of
 * the panel, so React unmounts the old <input> and mounts a fresh one — and focus goes to
 * <body>. MUI fires `onChange` only once every section holds something, i.e. on the FIRST
 * digit of the year; that change re-renders the panel (`useTypedDateValue`), the input is
 * replaced, and the user is thrown out of the field at 01/12/0002 with no way to type 2026.
 * Day and month never re-rendered anything, which is why only the year was affected.
 */
const DatePickerTextField = React.forwardRef<HTMLDivElement, any>((params, ref) => (
  <StyledTextField {...params} ref={ref} fullWidth placeholder="DD/MM/YYYY" />
));
DatePickerTextField.displayName = 'DatePickerTextField';

const TimePickerTextField = React.forwardRef<HTMLDivElement, any>((params, ref) => (
  <StyledTextField {...params} ref={ref} fullWidth placeholder="HH:mm" />
));
TimePickerTextField.displayName = 'TimePickerTextField';

const AutocompleteBase = styled(Autocomplete)({
  width: '100%',
  '& .MuiOutlinedInput-root': {
    padding: '0 12px', // Adjust padding for Autocomplete
    height: '44px',
    borderRadius: '10px',
    backgroundColor: '#FFF',
    border: 'none', // Remove native border to use fieldset border
    '& fieldset': {
      borderColor: 'hsl(var(--primary))',
      borderWidth: '2px',
    },
    '&:hover fieldset': {
      borderColor: 'hsl(var(--primary))',
    },
    '&.Mui-focused fieldset': {
      borderColor: 'hsl(var(--primary))',
    },
  },
  '& .MuiAutocomplete-input': {
    fontFamily: "'Poppins', sans-serif",
    fontSize: '14px',
    color: '#000',
  }
});

/**
 * KP1-I57, re-fixed by **KP1-I536**: an Autocomplete's option list is portaled to <body>,
 * so nothing about this panel's own layout stops it opening straight over the Clear/Apply
 * bar that KP1-I75 pinned to the bottom.
 *
 * Three constraints make that impossible, and they belong on the base component rather than
 * on each call site so any dropdown added here later inherits them:
 *
 *  - **an explicit `boundary`** — the scrolling field area, passed down through
 *    `OptionListBoundary`. This is the part KP1-I57 got wrong and why the ticket came back:
 *    it relied on Popper's DEFAULT boundary, `'clippingParents'`, which resolves against the
 *    reference's scroll ancestors **and the viewport**, and in practice the viewport is what
 *    won. Measured on the Skip Loader panel before this change: the list opened `bottom`,
 *    ran 69px past the field area and sat 47px over the action bar, while still fitting
 *    inside the window — so `flip` saw no overflow to correct and left it there.
 *  - **`tether: false`**, so `preventOverflow` may detach the list from its field rather
 *    than letting it hang out of the boundary to stay attached (tethering is Popper's
 *    default and is exactly what keeps an overflowing list glued where it does not fit).
 *  - **a height cap**, so a long list still fits ABOVE the field when `flip` sends it there
 *    rather than being clamped on top of its own input.
 */
const OPTION_LIST_MAX_HEIGHT = 176; // ~4.5 rows; short enough to fit either side of a field

/**
 * The element every option list must stay inside — `.filter-panel-content`, the scrolling
 * field area whose bottom edge is exactly where the action bar begins.
 *
 * A context rather than a prop because `StyledAutocomplete` has thirteen call sites in this
 * file and a boundary that one of them could forget to pass is a boundary that will be
 * forgotten. `null` falls back to Popper's own default, so the component still renders
 * sensibly outside the panel.
 */
const OptionListBoundary = React.createContext<HTMLElement | null>(null);

/**
 * A component, not a string: `StyledAutocomplete` is defined at module scope where
 * `useTranslation` cannot be called, and the panel's own `t` is scoped inside the
 * FilterPanel function below (KP1-I91).
 */
const NoMatchesText: React.FC = () => {
  const { t } = useTranslation(['common']);
  return <>{t('common:emptyStates.noMatches', 'No matches found')}</>;
};

const StyledAutocomplete: React.FC<any> = (props) => {
  const boundary = React.useContext(OptionListBoundary);

  return (
  <AutocompleteBase
    /**
     * KP1-I91: "No matches found" rather than MUI's bare "No options", for every dropdown
     * in this panel at once — the ticket asks for it on any field searched with data that
     * matches nothing, not just the Enquiry form's Area Name.
     *
     * Set here on the base rather than per call site so a filter added later inherits it,
     * and overridable by a caller that passes its own. The default sits in the shared
     * `common` namespace; the literal is i18next's defaultValue so a missing key can never
     * render as raw text (KP1-I56).
     */
    noOptionsText={props.noOptionsText ?? <NoMatchesText />}
    {...props}
    /*
     * AFTER `{...props}`, deliberately: these two constraints are the panel's, not a
     * caller's suggestion, and spreading props last silently dropped them for any call site
     * that passed its own `slotProps`. A caller with a genuine need merges into
     * `props.slotProps`, which is read here rather than overwritten.
     */
    slotProps={{
      ...(props.slotProps ?? {}),
      listbox: {
        ...(props.slotProps?.listbox ?? {}),
        sx: { maxHeight: `${OPTION_LIST_MAX_HEIGHT}px`, ...(props.slotProps?.listbox?.sx ?? {}) },
      },
      popper: {
        ...(props.slotProps?.popper ?? {}),
        modifiers: [
          {
            name: 'flip',
            enabled: true,
            options: { padding: 8, ...(boundary ? { boundary } : {}) },
          },
          {
            name: 'preventOverflow',
            enabled: true,
            options: { padding: 8, altAxis: true, tether: false, ...(boundary ? { boundary } : {}) },
          },
        ],
      },
    }}
  />
  );
};

/** Every field empty — an empty string means "All" for a given filter. */
const EMPTY_FILTERS: FilterValues = {
  fromDate: '',
  toDate: '',
  projectService: '',
  transactionType: '',
  paymentMode: '',
  status: '',
  contract: '',
  preferredDate: '',
  preferredTime: '',
  customerType: '',
  customerStatus: '',
  feedback: '',
  supervisor: '',
  enquiryType: ''
};

const FilterPanel: React.FC<FilterPanelProps> = ({
  onClose,
  onApply,
  mode = 'transaction',
  fields,
  supervisorOptions = [],
  initialValues,
  dateLabels,
  allowFutureDates = false
}) => {
  const { t } = useTranslation(['transactions', 'invoice', 'common', 'adminEnquiries']);

  const [filters, setFilters] = useState<FilterValues>({ ...EMPTY_FILTERS, ...initialValues });
  /** The scrolling field area, published to every option list as its boundary (KP1-I536). */
  const [fieldAreaEl, setFieldAreaEl] = useState<HTMLDivElement | null>(null);

  /**
   * KP1-I77: the panel's pickers are the pair a tester is most likely to have open at
   * once — From and To sit one above the other. Each drives MUI's controlled `open`
   * through the shared registry, so opening one closes the other (and any picker
   * elsewhere on the page) without depending on a click reaching `document`.
   *
   * The `request` mode's Preferred Date/Time pickers join the same slot; the hooks are
   * called unconditionally because that mode is chosen at render time.
   */
  const fromPicker = useExclusivePicker();
  // KP1-I198: the calendar's month names come from the ADAPTER, not from a `t()` key.
  const pickerLocale = usePickerLocale();

  const toPicker = useExclusivePicker();
  const preferredDatePicker = useExclusivePicker();
  const preferredTimePicker = useExclusivePicker();

  /**
   * Reopening the panel must show the filters currently in effect — including any the
   * caller changed elsewhere (e.g. list tabs that write the same keys), which is why
   * this re-seeds rather than relying on the initial useState value.
   */
  React.useEffect(() => {
    setFilters({ ...EMPTY_FILTERS, ...initialValues });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(initialValues)]);

  /**
   * Which fields carry a value — highlighted from the panel's LIVE values, so the highlight
   * follows the user's hands: clearing a field un-highlights it at once, picking one lights
   * it. The panel opens seeded from the applied state (`initialValues`), so on open the
   * highlighted set IS what the list is filtered by. Blank and `'all'` are "no value"
   * (`utils/filterCount`), the same rule the Filter button's badge counts with.
   */
  const groupClass = (key: string) =>
    isFilterValueSet(filters[key]) ? 'filter-group filter-group--applied' : 'filter-group';

  /** `fields` replaces the hardcoded `mode` layouts entirely. */
  const useCustomFields = Array.isArray(fields) && fields.length > 0;

  /**
   * KP1-I56: a `fields` dropdown fell back to `field.label` for its placeholder, so
   * every one of them printed its own label twice — "Customer Type" above the box and
   * "Customer Type" inside it. The `mode` layouts below already say "Select"; this is
   * the same default for the path that replaced them.
   *
   * The literal is passed as i18next's defaultValue rather than relying on the key
   * existing: a missing key in this package fails silently as visible raw text, and a
   * placeholder reading `common:placeholders.select` would be worse than the bug.
   */
  const selectPlaceholder = t('common:placeholders.select', 'Select');

  const handleClearCustom = () => {
    // Keep the caller's keys present but empty, so "All" resolves rather than undefined.
    const cleared: FilterValues = { ...EMPTY_FILTERS };
    (fields ?? []).forEach((field) => { cleared[field.key] = ''; });
    setFilters(cleared);
  };

  const handleInputChange = (field: keyof FilterValues, value: string) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleDateChange = (field: 'fromDate' | 'toDate' | 'preferredDate', date: Dayjs | null) => {
    if (date) {
      handleInputChange(field, date.format('DD/MM/YYYY'));
    } else {
      handleInputChange(field, '');
    }
  };

  const handleTimeChange = (time: Dayjs | null) => {
    if (time) {
      handleInputChange('preferredTime', time.format('HH:mm'));
    } else {
      handleInputChange('preferredTime', '');
    }
  };


  const handleClear = () => {
    /* A half-typed date is the pickers' own draft — empty it too, not only the strings. */
    fromTyped.reset();
    toTyped.reset();
    preferredTyped.reset();
    if (useCustomFields) {
      handleClearCustom();
      return;
    }
    setFilters(EMPTY_FILTERS);
  };

  const handleApply = () => {
    // A field hidden by `visibleWhen` must not carry a value the user can no longer see.
    const hidden = (fields ?? []).filter((field) => field.visibleWhen && !field.visibleWhen(filters));
    if (!hidden.length) {
      onApply(filters);
      return;
    }
    const cleaned = { ...filters };
    hidden.forEach((field) => { cleaned[field.key] = ''; });
    onApply(cleaned);
  };

  /**
   * The range ends as dayjs, parsed with the panel's own DD/MM/YYYY dialect (the APIs
   * use YYYY-MM-DD; conversion happens at the caller's boundary). One source for both
   * the To picker's value and the bounds each picker puts on the other (KP1-I65).
   */
  const fromDateValue = filters.fromDate ? dayjs(filters.fromDate, 'DD/MM/YYYY') : null;
  const toDateValue = filters.toDate ? dayjs(filters.toDate, 'DD/MM/YYYY') : null;

  /*
   * What the three pickers SHOW while the user types (`useTypedDateValue`): MUI's own Dayjs, so
   * typing 01/12/2026 from the keyboard is not cut short at 01/12/0002. The panel's strings above
   * (bounds, Apply) only change once a date is complete.
   */
  const fromTyped = useTypedDateValue(filters.fromDate, parsePanelDate, formatPanelDate, (v) => handleInputChange('fromDate', v ?? ''));
  const toTyped = useTypedDateValue(filters.toDate, parsePanelDate, formatPanelDate, (v) => handleInputChange('toDate', v ?? ''));
  const preferredTyped = useTypedDateValue(filters.preferredDate, parsePanelDate, formatPanelDate, (v) => handleInputChange('preferredDate', v ?? ''));

  /**
   * KP1-I78: the range filters records that already exist, so both ends stop at today
   * unless the caller opted out (`allowFutureDates`). Computed per render rather than
   * memoised, so a panel left open across midnight still bounds correctly.
   *
   * This stacks with KP1-I65's cross-bounds instead of replacing them: `From` is capped
   * by whichever comes FIRST — a chosen `To`, or today.
   */
  const latestSelectable = allowFutureDates ? null : dayjs().endOf('day');
  const earlier = (a: Dayjs | null, b: Dayjs | null) =>
    a && b ? (a.isBefore(b) ? a : b) : (a ?? b);

  const fromMaxDate = earlier(toDateValue, latestSelectable);

  // Options as objects for stability and localization
  const projectOptions = [
    { label: t('transactions:filters.allProject'), value: '' },
    { label: t('transactions:filters.wasteCollection'), value: 'Waste Collection' },
    { label: t('transactions:filters.wasteDisposal'), value: 'Waste Disposal' },
    { label: t('transactions:filters.constructionWaste'), value: 'Construction Waste Removal' }
  ];
  const typeOptions = [
    { label: t('transactions:filters.all'), value: '' },
    { label: t('transactions:filters.topUp'), value: 'Top-up' },
    { label: t('transactions:filters.payment'), value: 'Payment' },
    { label: t('transactions:filters.refund'), value: 'Refund' }
  ];
  const modeOptions = [
    { label: t('transactions:filters.allMode'), value: '' },
    { label: t('transactions:filters.wallet'), value: 'Wallet' },
    { label: t('transactions:filters.card'), value: 'Card' },
    { label: t('transactions:filters.bankTransfer'), value: 'Bank Transfer' }
  ];

  const statusOptions = [
    { label: t('transactions:filters.all'), value: '' },
    { label: t('transactions:filters.paid'), value: 'paid' },
    { label: t('transactions:filters.pending'), value: 'pending' },
    { label: t('transactions:filters.inProgress'), value: 'in-progress' },
    { label: t('transactions:filters.scheduled'), value: 'scheduled' },
    { label: t('transactions:filters.completed'), value: 'completed' }
  ];
  const contractOptions = [
    { label: t('transactions:filters.allContracts'), value: '' },
    { label: "Contract 1", value: "contract-1" },
    { label: "Contract 2", value: "contract-2" },
    { label: "Contract 3", value: "contract-3" }
  ];

  const customerTypeOptions = [
    { label: t('transactions:filters.all'), value: '' },
    { label: 'Postpaid', value: 'Postpaid' },
    { label: 'Prepaid', value: 'Prepaid' }
  ];

  const customerStatusOptions = [
    { label: t('transactions:filters.all'), value: '' },
    { label: 'Active', value: 'Active' },
    { label: 'Hold', value: 'Hold' }
  ];

  const enquiryStatusOptions = [
    { label: t('adminEnquiries:list.filters.allStatuses'), value: '' },
    { label: t('adminEnquiries:status.active'), value: 'active' },
    { label: t('adminEnquiries:status.secured'), value: 'secured' },
    { label: t('adminEnquiries:status.lost'), value: 'lost' }
  ];

  const enquirySupervisorOptions = [
    { label: t('adminEnquiries:list.filters.allSupervisors'), value: '' },
    { label: t('adminEnquiries:list.unassigned'), value: 'unassigned' },
    ...supervisorOptions
  ];

  const enquiryTypeOptions = [
    { label: t('adminEnquiries:list.filters.allTypes'), value: '' },
    { label: t('adminEnquiries:list.types.enquiry'), value: 'enquiry' },
    { label: t('adminEnquiries:list.types.renewal'), value: 'renewal' }
  ];

  const feedbackStatusOptions = [
    { label: t('transactions:filters.all'), value: '' },
    { label: 'Excellent', value: 'Excellent' },
    { label: 'Very Good', value: 'Very Good' },
    { label: 'Good', value: 'Good' },
    { label: 'Poor', value: 'Poor' }
  ];

  return (
    <>
      {/*
        * KP1-I203's sibling, KP1-I205 — the page behind the drawer is DIMMED.
        *
        * `.filter-panel` is `position: fixed` and slides over the list, but nothing separated
        * the two: the table stayed at full contrast behind it, so the panel read as part of
        * the page rather than as a thing that had opened over it, and it was not obvious that
        * the list underneath was no longer what you were interacting with.
        *
        * It lives HERE rather than in each caller because every listing screen in both portals
        * mounts this same component, and a backdrop that half the screens had would be worse
        * than none. Callers mount `FilterPanel` only while it is open, so its presence IS the
        * open state — there is no `open` prop to gate this on.
        *
        * Clicking it closes, which is the same discard the ✕ already performs: filters are
        * committed by Apply, so dismissing an unapplied panel loses nothing that was not
        * already lost by ✕. `aria-hidden` because it is decorative — the ✕ is the accessible
        * way out, and a screen-reader user should not meet a second nameless control.
        *
        * z-index 998 sits directly under the panel's 999 and well under MUI's portalled
        * poppers (1300), so the date pickers this panel opens still render above both.
        */}
      <div className="filter-panel-backdrop" onClick={onClose} aria-hidden="true" />
      <Box className="filter-panel">
      <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale={pickerLocale}>
        <div className="filter-panel-header">
          <button className="close-button" onClick={onClose}
          aria-label={t('common:buttons.close')}>
            <X size={24} />
          </button>
        </div>

        {/*
          * KP1-I55: one Clear only. This row used to carry an underlined "Clear"
          * link next to the heading that did exactly what the Clear button in
          * `filter-panel-actions` does — two controls, one behaviour.
          */}
        <div className="filter-panel-title">
          <h3>{t('transactions:filters.title')}</h3>
        </div>

        {/*
          * KP1-I536 — the field area IS the boundary for every option list below, so a
          * dropdown can never open over the Clear / Apply bar. A callback ref rather than
          * `useRef`, because the context value has to change once the node exists and
          * `ref.current` is still null on the render that reads it.
          */}
        <OptionListBoundary.Provider value={fieldAreaEl}>
        <div className="filter-panel-content" ref={setFieldAreaEl}>
          {/*
            * KP1-I65: the range can only be built forwards. `To` cannot go before a chosen
            * `From`, and `From` cannot go past a chosen `To` — the second half matters
            * because picking To first would otherwise leave an inverted range reachable,
            * which is the same defect from the other end. Both bounds are undefined until
            * their counterpart is set, so an empty panel still offers every date.
            */}
          <div className={groupClass('fromDate')}>
            <label>{dateLabels?.from ?? t('transactions:filters.fromDate')}</label>
            <DatePicker
              value={fromTyped.value}
              onChange={fromTyped.onChange}
              format="DD/MM/YYYY"
              open={fromPicker.open}
              onOpen={fromPicker.onOpen}
              onClose={fromPicker.onClose}
              maxDate={fromMaxDate ?? undefined}
              enableAccessibleFieldDOMStructure={false}
              /*
               * KP1-I532 — this is NOT a taste decision, it is what makes the popper rule work.
               *
               * MUI X opens the popup with a Grow transition, i.e. a CSS `scale` that starts near
               * zero. Popper.js positions the popup on the frame it opens, measures it MID-SCALE
               * (189px against a real 336px here), finds no overflow to correct, and never runs
               * again — so the full-size calendar ends up hanging off the bottom of the screen with
               * its correction already skipped. `reduceAnimations` swaps Grow for Fade: opacity
               * only, no transform, so the box popper measures is the box the user sees.
               */
              reduceAnimations
              /* KP1-I532 — one calendar palette, on the tokens. See pickerCalendarSx. */
              slotProps={{
                popper: pickerPopperProps,
                desktopPaper: { sx: pickerCalendarSx },
                mobilePaper: { sx: pickerCalendarSx },
              }}
              slots={{
                textField: DatePickerTextField,
              }}
            />
          </div>

          <div className={groupClass('toDate')}>
            <label>{dateLabels?.to ?? t('transactions:filters.toDate')}</label>
            <DatePicker
              value={toTyped.value}
              onChange={toTyped.onChange}
              format="DD/MM/YYYY"
              open={toPicker.open}
              onOpen={toPicker.onOpen}
              onClose={toPicker.onClose}
              minDate={fromDateValue ?? undefined}
              maxDate={latestSelectable ?? undefined}
              enableAccessibleFieldDOMStructure={false}
              /*
               * KP1-I532 — this is NOT a taste decision, it is what makes the popper rule work.
               *
               * MUI X opens the popup with a Grow transition, i.e. a CSS `scale` that starts near
               * zero. Popper.js positions the popup on the frame it opens, measures it MID-SCALE
               * (189px against a real 336px here), finds no overflow to correct, and never runs
               * again — so the full-size calendar ends up hanging off the bottom of the screen with
               * its correction already skipped. `reduceAnimations` swaps Grow for Fade: opacity
               * only, no transform, so the box popper measures is the box the user sees.
               */
              reduceAnimations
              /* KP1-I532 — one calendar palette, on the tokens. See pickerCalendarSx. */
              slotProps={{
                popper: pickerPopperProps,
                desktopPaper: { sx: pickerCalendarSx },
                mobilePaper: { sx: pickerCalendarSx },
              }}
              slots={{
                textField: DatePickerTextField,
              }}
            />
          </div>

          {/* Caller-defined dropdowns, driven by the module's own table columns. */}
          {useCustomFields && fields!.filter((field) => !field.visibleWhen || field.visibleWhen(filters)).map((field) => (
            <div className={groupClass(field.key)} key={field.key}>
              <label>{field.label}</label>
              <StyledAutocomplete
                options={field.options}
                getOptionLabel={(option: any) => option.label || ''}
                isOptionEqualToValue={(option: any, value: any) => {
                  if (typeof value === 'string') return option.value === value;
                  return option.value === value.value;
                }}
                value={field.options.find(opt => opt.value === (filters[field.key] ?? '')) || null}
                onChange={(_, newValue: any) => handleInputChange(field.key, newValue?.value ?? '')}
                renderInput={(params) => (
                  <StyledTextField {...params} placeholder={field.placeholder ?? selectPlaceholder} />
                )}
              />
            </div>
          ))}

          {!useCustomFields && mode === 'transaction' && (
            <>
              <div className={groupClass('projectService')}>
                <label>{t('transactions:filters.projectService')}</label>
                <StyledAutocomplete
                  options={projectOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={projectOptions.find(opt => opt.value === filters.projectService) || null}
                  onChange={(_, newValue: any) => handleInputChange('projectService', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder={t('transactions:filters.projectService')} />
                  )}
                />
              </div>

              <div className={groupClass('transactionType')}>
                <label>{t('transactions:filters.transactionType')}</label>
                <StyledAutocomplete
                  options={typeOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={typeOptions.find(opt => opt.value === filters.transactionType) || null}
                  onChange={(_, newValue: any) => handleInputChange('transactionType', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder={t('transactions:filters.transactionType')} />
                  )}
                />
              </div>

              <div className={groupClass('paymentMode')}>
                <label>{t('transactions:filters.paymentMode')}</label>
                <StyledAutocomplete
                  options={modeOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={modeOptions.find(opt => opt.value === filters.paymentMode) || null}
                  onChange={(_, newValue: any) => handleInputChange('paymentMode', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder={t('transactions:filters.paymentMode')} />
                  )}
                />
              </div>
            </>
          )}

          {!useCustomFields && mode === 'request' && (
            <>
              <div className={groupClass('status')}>
                <label>{t('invoice:filters.status')}</label>
                <StyledAutocomplete
                  options={statusOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={statusOptions.find(opt => opt.value === filters.status) || null}
                  onChange={(_, newValue: any) => handleInputChange('status', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder={t('invoice:filters.status')} />
                  )}
                />
              </div>

              <div className={groupClass('contract')}>
                <label>{t('transactions:filters.contract')}</label>
                <StyledAutocomplete
                  options={contractOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={contractOptions.find(opt => opt.value === filters.contract) || null}
                  onChange={(_, newValue: any) => handleInputChange('contract', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder={t('transactions:filters.contract')} />
                  )}
                />
              </div>

              <div className={groupClass('preferredDate')}>
                <label>{t('transactions:filters.preferredDate')}</label>
                <DatePicker
                  value={preferredTyped.value}
                  onChange={preferredTyped.onChange}
                  format="DD/MM/YYYY"
                  open={preferredDatePicker.open}
                  onOpen={preferredDatePicker.onOpen}
                  onClose={preferredDatePicker.onClose}
                  enableAccessibleFieldDOMStructure={false}
                  /*
                   * KP1-I532 — this is NOT a taste decision, it is what makes the popper rule work.
                   *
                   * MUI X opens the popup with a Grow transition, i.e. a CSS `scale` that starts near
                   * zero. Popper.js positions the popup on the frame it opens, measures it MID-SCALE
                   * (189px against a real 336px here), finds no overflow to correct, and never runs
                   * again — so the full-size calendar ends up hanging off the bottom of the screen with
                   * its correction already skipped. `reduceAnimations` swaps Grow for Fade: opacity
                   * only, no transform, so the box popper measures is the box the user sees.
                   */
                  reduceAnimations
                  /* KP1-I532 — one calendar palette, on the tokens. See pickerCalendarSx. */
                  slotProps={{
                    popper: pickerPopperProps,
                    desktopPaper: { sx: pickerCalendarSx },
                    mobilePaper: { sx: pickerCalendarSx },
                  }}
                  slots={{
                    textField: DatePickerTextField,
                  }}
                />
              </div>

              <div className={groupClass('preferredTime')}>
                <label>{t('transactions:filters.preferredTime')}</label>
                <TimePicker
                  value={filters.preferredTime ? dayjs(filters.preferredTime, 'HH:mm') : null}
                  onChange={(time) => handleTimeChange(time)}
                  open={preferredTimePicker.open}
                  onOpen={preferredTimePicker.onOpen}
                  onClose={preferredTimePicker.onClose}
                  enableAccessibleFieldDOMStructure={false}
                  /*
                   * KP1-I532 — this is NOT a taste decision, it is what makes the popper rule work.
                   *
                   * MUI X opens the popup with a Grow transition, i.e. a CSS `scale` that starts near
                   * zero. Popper.js positions the popup on the frame it opens, measures it MID-SCALE
                   * (189px against a real 336px here), finds no overflow to correct, and never runs
                   * again — so the full-size calendar ends up hanging off the bottom of the screen with
                   * its correction already skipped. `reduceAnimations` swaps Grow for Fade: opacity
                   * only, no transform, so the box popper measures is the box the user sees.
                   */
                  reduceAnimations
                  slots={{
                    textField: TimePickerTextField,
                  }}
                />
              </div>
            </>
          )}

          {!useCustomFields && mode === 'customer' && (
            <>
              <div className={groupClass('customerType')}>
                <label>Customer Type</label>
                <StyledAutocomplete
                  options={customerTypeOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={customerTypeOptions.find(opt => opt.value === filters.customerType) || null}
                  onChange={(_, newValue: any) => handleInputChange('customerType', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder="Select" />
                  )}
                />
              </div>

              <div className={groupClass('customerStatus')}>
                <label>Status</label>
                <StyledAutocomplete
                  options={customerStatusOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={customerStatusOptions.find(opt => opt.value === filters.customerStatus) || null}
                  onChange={(_, newValue: any) => handleInputChange('customerStatus', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder="Select" />
                  )}
                />
              </div>
            </>
          )}

          {!useCustomFields && mode === 'enquiry' && (
            <>
              <div className={groupClass('status')}>
                <label>{t('adminEnquiries:list.filters.status')}</label>
                <StyledAutocomplete
                  options={enquiryStatusOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={enquiryStatusOptions.find(opt => opt.value === filters.status) || null}
                  onChange={(_, newValue: any) => handleInputChange('status', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder={t('adminEnquiries:form.placeholders.select')} />
                  )}
                />
              </div>

              <div className={groupClass('supervisor')}>
                <label>{t('adminEnquiries:list.filters.supervisor')}</label>
                <StyledAutocomplete
                  options={enquirySupervisorOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={enquirySupervisorOptions.find(opt => opt.value === filters.supervisor) || null}
                  onChange={(_, newValue: any) => handleInputChange('supervisor', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder={t('adminEnquiries:form.placeholders.select')} />
                  )}
                />
              </div>

              <div className={groupClass('enquiryType')}>
                <label>{t('adminEnquiries:list.filters.enquiryType')}</label>
                <StyledAutocomplete
                  options={enquiryTypeOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={enquiryTypeOptions.find(opt => opt.value === filters.enquiryType) || null}
                  onChange={(_, newValue: any) => handleInputChange('enquiryType', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder={t('adminEnquiries:form.placeholders.select')} />
                  )}
                />
              </div>
            </>
          )}

          {!useCustomFields && mode === 'feedback' && (
            <>
              <div className={groupClass('customerType')}>
                <label>Customer Type</label>
                <StyledAutocomplete
                  options={customerTypeOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={customerTypeOptions.find(opt => opt.value === filters.customerType) || null}
                  onChange={(_, newValue: any) => handleInputChange('customerType', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder="Select" />
                  )}
                />
              </div>

              <div className={groupClass('feedback')}>
                <label>Feedback Rating</label>
                <StyledAutocomplete
                  options={feedbackStatusOptions}
                  getOptionLabel={(option: any) => option.label || ''}
                  isOptionEqualToValue={(option: any, value: any) => {
                    if (typeof value === 'string') return option.value === value;
                    return option.value === value.value;
                  }}
                  value={feedbackStatusOptions.find(opt => opt.value === filters.feedback) || null}
                  onChange={(_, newValue: any) => handleInputChange('feedback', newValue?.value ?? '')}
                  renderInput={(params) => (
                    <StyledTextField {...params} placeholder="Select" />
                  )}
                />
              </div>
            </>
          )}
        </div>
        </OptionListBoundary.Provider>

        <div className="filter-panel-actions">
          <Button variant="outline-primary" className="clear-button" onClick={handleClear}>{t('common:buttons.clear')}</Button>
          <Button variant="primary" className="apply-button" onClick={handleApply}>{t('common:buttons.apply')}</Button>
        </div>
      </LocalizationProvider>
      </Box >
    </>
  );
};

export default FilterPanel;
