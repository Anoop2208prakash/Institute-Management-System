// client/src/components/common/CustomSelect.tsx

import React, {
    useState,
    useEffect,
    useMemo,
    useRef,
    useId
} from 'react';

import Box from '@mui/material/Box';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import CircularProgress from '@mui/material/CircularProgress';

import {
    type SelectChangeEvent
} from '@mui/material';

import './CustomSelect.scss';

// --- OPTION INTERFACE ---

interface Option {
    value: string | number;
    label: string;
}

// --- COMPONENT PROPS ---

interface CustomSelectProps {
    label: string;
    value: string | number;

    onChange: (
        event: SelectChangeEvent<string | number>
    ) => void;

    options: Option[];

    width?: string | number;
    placeholder?: string;
    disabled?: boolean;
    required?: boolean;

    // --- SEARCH PROPS ---

    searchable?: boolean;
    searchPlaceholder?: string;
    loading?: boolean;

    // --- OPTIONAL SERVER-SIDE SEARCH ---

    onSearch?: (searchTerm: string) => void;
    debounceDelay?: number;
}

// --- MAIN COMPONENT ---

const CustomSelect: React.FC<CustomSelectProps> = ({
    label,
    value,
    onChange,
    options,

    width = '100%',
    placeholder = 'Select...',
    disabled = false,
    required = false,

    searchable = true,
    searchPlaceholder = 'Search...',
    loading = false,

    onSearch,
    debounceDelay = 350
}) => {

    // --- STATE ---

    const [inputValue, setInputValue] = useState('');

    const [searchTerm, setSearchTerm] = useState('');

    const [isOpen, setIsOpen] = useState(false);

    const [isTyping, setIsTyping] = useState(false);

    const [selectedOption, setSelectedOption] =
        useState<Option | null>(null);

    const inputId = useId();

    // --- SEARCH CALLBACK REF ---

    const onSearchRef = useRef(onSearch);

    useEffect(() => {

        onSearchRef.current = onSearch;

    }, [onSearch]);

    // --- FIND MATCHING OPTION ---

    const matchedOption = useMemo(() => {

        return options.find(
            option => option.value === value
        );

    }, [options, value]);

    // --- PRESERVE SELECTED OPTION ---

    useEffect(() => {

        // Supports default options with empty-string values.

        if (matchedOption) {

            setSelectedOption(matchedOption);

            return;
        }

        if (value === '') {

            setSelectedOption(null);

            return;
        }

        setSelectedOption(previous =>
            previous?.value === value
                ? previous
                : null
        );

    }, [value, matchedOption]);

    // --- CURRENT SELECTED OPTION ---

    const currentOption = useMemo<Option | null>(() => {

        if (matchedOption) {

            return matchedOption;
        }

        if (value === '') {

            return null;
        }

        if (selectedOption?.value === value) {

            return selectedOption;
        }

        // Preserve externally supplied values while
        // database options are still loading.

        return {
            value,
            label: String(value)
        };

    }, [value, matchedOption, selectedOption]);

    // --- SYNC SELECTED LABEL ---

    useEffect(() => {

        if (!isTyping) {

            setInputValue(
                currentOption?.label || ''
            );
        }

    }, [currentOption, isTyping]);

    // --- PRESERVE SELECTED OPTION IN OPTIONS ---

    const availableOptions = useMemo<Option[]>(() => {

        if (
            currentOption &&
            !options.some(
                option =>
                    option.value === currentOption.value
            )
        ) {

            return [
                currentOption,
                ...options
            ];
        }

        return options;

    }, [options, currentOption]);

    // --- DATABASE SEARCH WITH DEBOUNCE ---

    const hasServerSearch = Boolean(onSearch);

    useEffect(() => {

        if (
            !searchable ||
            !hasServerSearch ||
            !isOpen ||
            disabled
        ) {
            return;
        }

        const timer = setTimeout(() => {

            onSearchRef.current?.(
                searchTerm.trim()
            );

        }, debounceDelay);

        return () => {

            clearTimeout(timer);

        };

    }, [
        searchTerm,
        debounceDelay,
        searchable,
        hasServerSearch,
        isOpen,
        disabled
    ]);

    // --- FILTER SEARCH RESULTS ---

    const filterOptions = (
        available: Option[]
    ): Option[] => {

        // Server-side results are already filtered.

        if (hasServerSearch) {

            return available.filter(option =>
                options.some(
                    item => item.value === option.value
                )
            );
        }

        // Normal dropdown without search.

        if (!searchable) {

            return available;
        }

        const query = searchTerm
            .trim()
            .toLowerCase();

        if (!query) {

            return available;
        }

        const searchWords = query.split(/\s+/);

        return available

            .filter(option => {

                const optionLabel =
                    option.label.toLowerCase();

                const optionValue =
                    String(option.value).toLowerCase();

                return searchWords.every(word =>

                    optionLabel.includes(word) ||
                    optionValue.includes(word)

                );

            })

            .sort((first, second) => {

                const firstLabel =
                    first.label.toLowerCase();

                const secondLabel =
                    second.label.toLowerCase();

                // --- EXACT MATCHES FIRST ---

                const firstExact =
                    firstLabel === query;

                const secondExact =
                    secondLabel === query;

                if (firstExact !== secondExact) {

                    return firstExact ? -1 : 1;
                }

                // --- STARTING MATCHES NEXT ---

                const firstStarts =
                    firstLabel.startsWith(query);

                const secondStarts =
                    secondLabel.startsWith(query);

                if (firstStarts !== secondStarts) {

                    return firstStarts ? -1 : 1;
                }

                // --- ALPHABETICAL SORTING ---

                return firstLabel.localeCompare(
                    secondLabel
                );

            });
    };

    // --- OPEN DROPDOWN ---

    const handleOpen = () => {

        if (disabled) return;

        setIsOpen(true);
    };

    // --- CLOSE DROPDOWN ---

    const handleClose = () => {

        setIsOpen(false);

        setIsTyping(false);

        setSearchTerm('');

        setInputValue(
            currentOption?.label || ''
        );
    };

    // --- HANDLE OPTION SELECTION ---

    const handleChange = (
        newOption: Option | null
    ) => {

        // When an empty-string option exists,
        // use it as the default selection.

        const nextOption =
            newOption ??
            options.find(
                option => option.value === ''
            ) ??
            null;

        setSelectedOption(nextOption);

        setInputValue(
            nextOption?.label || ''
        );

        setSearchTerm('');

        setIsTyping(false);

        setIsOpen(false);

        // Preserve compatibility with existing
        // SelectChangeEvent-based components.

        const changeEvent = {

            target: {

                value: nextOption?.value ?? '',

                name: inputId

            }

        } as SelectChangeEvent<string | number>;

        onChange(changeEvent);
    };

    // --- HANDLE DISABLED STATE ---

    useEffect(() => {

        if (disabled) {

            setIsOpen(false);

            setIsTyping(false);

            setSearchTerm('');
        }

    }, [disabled]);

    // --- RENDER COMPONENT ---

    return (

        <Box
            className="custom-select-container"
            sx={{

                width,

                minWidth: 'min(160px, 100%)',

                maxWidth: '100%',

                flexShrink: 0,

                boxSizing: 'border-box'

            }}
        >

            {/* --- FIELD LABEL --- */}

            {(label || required) && (

                <label
                    htmlFor={inputId}
                    className="custom-label"
                >

                    {label}

                    {required && (

                        <span className="required">
                            *
                        </span>

                    )}

                </label>

            )}

            {/* --- SEARCHABLE AUTOCOMPLETE --- */}

            <Autocomplete<Option, false, boolean, false>

                id={inputId}

                className="custom-select-autocomplete"

                options={availableOptions}

                value={currentOption}

                inputValue={inputValue}

                open={isOpen}

                onOpen={handleOpen}

                onClose={handleClose}

                disabled={disabled}

                loading={loading}

                fullWidth

                autoHighlight

                openOnFocus

                selectOnFocus={searchable}

                // Prevent Escape from clearing selection.

                clearOnEscape={false}

                clearOnBlur

                // Always display dropdown arrow.

                forcePopupIcon

                // Permanently remove the X / clear icon.

                disableClearable={true}

                getOptionLabel={option =>
                    option.label
                }

                isOptionEqualToValue={(option, selected) =>
                    option.value === selected.value
                }

                // --- WIDTH AND INPUT FIX ---

                sx={{

                    width: '100%',

                    minWidth: 0,

                    '& .MuiAutocomplete-inputRoot': {

                        width: '100%',

                        minWidth: 0,

                        boxSizing: 'border-box'

                    },

                    '& .MuiAutocomplete-input': {

                        minWidth: '0 !important',

                        flex: '1 1 0',

                        textOverflow: 'ellipsis',

                        whiteSpace: 'nowrap',

                        overflow: 'hidden',

                        boxSizing: 'border-box'

                    },

                    '& .MuiAutocomplete-endAdornment': {

                        display: 'flex',

                        alignItems: 'center',

                        flexShrink: 0

                    },

                    '& .MuiAutocomplete-popupIndicator': {

                        flexShrink: 0

                    },

                    // Additional protection against
                    // displaying the clear icon.

                    '& .MuiAutocomplete-clearIndicator': {

                        display: 'none !important'

                    }

                }}

                // --- OPTION SELECTION ---

                onChange={(_, newOption) => {

                    handleChange(newOption);

                }}

                // --- SEARCH INPUT CHANGE ---

                onInputChange={(_, newInputValue, reason) => {

                    if (reason === 'input') {

                        if (!searchable) return;

                        setInputValue(newInputValue);

                        setSearchTerm(newInputValue);

                        setIsTyping(true);

                        setIsOpen(true);

                    } else if (reason === 'clear') {

                        setInputValue('');

                        setSearchTerm('');

                        setIsTyping(false);

                    } else if (reason === 'reset') {

                        if (!isTyping) {

                            setInputValue(newInputValue);
                        }

                    }
                }}

                // --- FILTER OPTIONS ---

                filterOptions={filterOptions}

                // --- LOADING STATE ---

                loadingText={

                    <div className="custom-select-loading">

                        <CircularProgress size={18} />

                        <span>Searching...</span>

                    </div>

                }

                // --- NO SEARCH RESULTS ---

                noOptionsText={

                    <div className="custom-select-no-options">

                        {searchTerm.trim()
                            ? 'No matching results found'
                            : 'No options available'
                        }

                    </div>

                }

                // --- INPUT FIELD ---

                renderInput={params => (

                    <TextField

                        {...params}

                        size="small"

                        fullWidth

                        required={required}

                        placeholder={
                            isOpen && searchable
                                ? searchPlaceholder
                                : placeholder
                        }

                        autoComplete="off"

                        inputProps={{

                            ...params.inputProps,

                            readOnly: !searchable,

                            'aria-label':
                                label || placeholder,

                            title:
                                !isTyping
                                    ? currentOption?.label
                                    : undefined

                        }}

                        InputProps={{

                            ...params.InputProps,

                            endAdornment: (

                                <>

                                    {loading && (

                                        <CircularProgress
                                            size={17}
                                            className="custom-select-input-loader"
                                        />

                                    )}

                                    {params.InputProps.endAdornment}

                                </>

                            )

                        }}

                    />

                )}

                // --- DROPDOWN OPTION DESIGN ---

                renderOption={(props, option) => {

                    const {
                        key,
                        ...optionProps
                    } = props;

                    return (

                        <li

                            key={`${typeof option.value}-${option.value}`}

                            {...optionProps}

                            title={option.label}

                            style={{

                                ...optionProps.style,

                                minWidth: 0,

                                boxSizing: 'border-box'

                            }}

                        >

                            <div
                                className="custom-select-option"
                                style={{

                                    width: '100%',

                                    minWidth: 0

                                }}
                            >

                                <span
                                    className="custom-select-option-label"
                                    style={{

                                        display: 'block',

                                        width: '100%',

                                        whiteSpace: 'normal',

                                        overflowWrap: 'break-word'

                                    }}
                                >

                                    {option.label}

                                </span>

                            </div>

                        </li>

                    );
                }}

                // --- DROPDOWN POPUP CLASS ---

                slotProps={{

                    popper: {

                        sx: {

                            minWidth: '180px',

                            maxWidth: 'calc(100vw - 24px)',

                            boxSizing: 'border-box'

                        }

                    },

                    paper: {

                        className: 'custom-select-menu-paper',

                        sx: {

                            width: '100%',

                            boxSizing: 'border-box',

                            overflow: 'hidden'

                        }

                    },

                    listbox: {

                        sx: {

                            maxHeight: '280px',

                            overflowY: 'auto',

                            overflowX: 'hidden',

                            '& .MuiAutocomplete-option': {

                                minHeight: '42px',

                                boxSizing: 'border-box',

                                whiteSpace: 'normal',

                                wordBreak: 'normal'

                            }

                        }

                    }

                }}

            />

        </Box>

    );
};

export default CustomSelect;