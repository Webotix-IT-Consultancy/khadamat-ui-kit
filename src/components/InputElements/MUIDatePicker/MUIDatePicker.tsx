import React from 'react';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import '../FormField.css';
import dayjs, { Dayjs } from 'dayjs';
import { Calendar } from 'lucide-react';
import ValidationMessage from '../../ValidationMessage/ValidationMessage';

import useExclusivePicker from '../../../hooks/useExclusivePicker';
import usePickerLocale from '../../../hooks/usePickerLocale';
import useTypedDateValue from '../../../hooks/useTypedDateValue';

/* ISO, as the forms store it (a datetime string parses too, as before). */
const parseIso = (value: string) => dayjs(value);
const formatIso = (date: Dayjs) => date.format('YYYY-MM-DD');
import pickerFieldSx from '../pickerFieldSx';
import pickerCalendarSx, { pickerPopperProps } from '../pickerCalendarSx';


interface MUIDatePickerProps {
    value: string | null;
    onChange: (value: string | null) => void;
    label?: string;
    error?: string;
    disabled?: boolean;
    required?: boolean;
    minDate?: Dayjs;
    /** The latest selectable day — later days are greyed out. The mirror of `minDate`; the
        schema still owns the typed half of the rule (a keyboard can enter any date). */
    maxDate?: Dayjs;
    helperText?: string;
}

const MUIDatePicker: React.FC<MUIDatePickerProps> = ({
    value,
    onChange,
    label,
    error,
    disabled = false,
    required = false,
    minDate,
    maxDate,
    helperText
}) => {
    // KP1-I77: one picker popup on screen at a time — see the hook for why MUI's own
    // click-away cannot be relied on for this.
    const picker = useExclusivePicker();
    // KP1-I198: the calendar's month names come from the ADAPTER, not from a `t()` key.
    const pickerLocale = usePickerLocale();
    /* Typing a date: the field holds MUI's own Dayjs, and the form hears YYYY-MM-DD only once the
       year is complete (see the hook). */
    const typed = useTypedDateValue(value, parseIso, formatIso, onChange);

    return (
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale={pickerLocale}>
            <div className={`form-field ${error ? 'has-error' : ''}`}>
                {label && (
                    // `input-label` alongside `field-label` (KP1-I107/I108): both are styled
                    // identically now, but carrying the pair keeps this label matching
                    // MUIAutocomplete's markup exactly.
                    <div className="field-label input-label">
                        <label>{label}</label>
                        {required && <span className="required-mark">*</span>}
                    </div>
                )}
                <DatePicker
                    value={typed.value}
                    onChange={typed.onChange}

                    // KP1-I95: without `format`, MUI X takes its display pattern from the
                    // adapter's locale — and AdapterDayjs with no `adapterLocale` is dayjs's
                    // default `en`, i.e. MM/DD/YYYY. Every date field in both portals rendered
                    // 12/21/2026 while the placeholder below promised DD/MM/YYYY and
                    // FilterPanel (which does pass `format`) showed the same date the other
                    // way round. DISPLAY only — `onChange` still emits YYYY-MM-DD for the API.
                    format="DD/MM/YYYY"
                    open={picker.open}
                    onOpen={picker.onOpen}
                    onClose={picker.onClose}
                    /*
                     * KP1-I532 — this is NOT a taste decision, it is what makes the rule above work.
                     *
                     * MUI X opens the popup with a Grow transition, i.e. a CSS `scale` that starts near
                     * zero. Popper.js positions the popup on the frame it opens, measures it MID-SCALE
                     * (189px against a real 336px here), finds no overflow, and never runs again — so the
                     * full-size calendar ends up hanging off the bottom of the screen with its correction
                     * already skipped. `reduceAnimations` swaps Grow for Fade: opacity only, no transform,
                     * so the box popper measures is the box the user sees.
                     */
                    reduceAnimations
                    disabled={disabled}
                    minDate={minDate}
                    maxDate={maxDate}
                    slots={{
                        // KP1-I109: was the literal #016937 — `:root --primary`, i.e. the
                        // CUSTOMER portal's green — so this icon stayed green inside the
                        // admin portal's gold theme. Same token InputField's icons use.
                        openPickerIcon: () => <Calendar size={20} color="hsl(var(--primary))" />,
                    }}
                    slotProps={{
                        /*
                         * KP1-I532: the calendar's own palette, on the design tokens.
                         * Stock MUI separates a selectable day from a disabled one by
                         * opacity alone and paints the chosen one in ITS blue, so a
                         * month that is mostly out of bounds — the On Hold preferred
                         * date, which may not be in the past — reads as a dead control.
                         * Both paper slots, because the popup is a Popper on desktop and
                         * a Dialog below the picker's own breakpoint.
                         */
                        /*
                         * KP1-I532: flip against the VIEWPORT, not against the dialog
                         * or drawer the field sits in — see `pickerPopperProps`.
                         */
                        popper: pickerPopperProps,
                        desktopPaper: { sx: pickerCalendarSx },
                        mobilePaper: { sx: pickerCalendarSx },
                        textField: {
                            fullWidth: true,
                            error: !!error,
                            /**
                             * KP1-I152: this block used to spell out the whole look against
                             * `.MuiOutlinedInput-root` / `.MuiInputBase-input` — classes
                             * `@mui/x-date-pickers` v8 no longer renders, so none of it
                             * applied and the field fell back to MUI's stock 56px/4px/Roboto
                             * outline. It now shares one definition with MUITimePicker;
                             * `pickerFieldSx` documents the DOM change and mirrors
                             * `.input-wrapper` in InputField.css (KP1-I99, I107/I108, I109).
                             *
                             * The old `placeholder: 'DD/MM/YYYY'` went with it: the accessible
                             * field has no <input> to carry a placeholder, and the empty
                             * sections already render the `format` above — DD/MM/YYYY — which
                             * is what was actually on screen the whole time.
                             */
                            sx: pickerFieldSx({ error: !!error, disabled }),
                        },
                    }}
                />
                {helperText && !error && <p className="helper-text">{helperText}</p>}
                <ValidationMessage error={error} />
            </div>
        </LocalizationProvider>
    );
};

export default MUIDatePicker;
