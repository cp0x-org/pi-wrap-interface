import { useIntl } from 'react-intl';

// material-ui
import MenuItem from '@mui/material/MenuItem';
import Select, { type SelectChangeEvent } from '@mui/material/Select';

// project imports
import useConfig from 'hooks/useConfig';
import { SUPPORTED_LOCALES } from 'ui-component/Locales';

// types
import type { I18n } from 'types/config';

// ==============================|| LANGUAGE SWITCHER ||============================== //

/**
 * Language names are always shown in their own language (endonyms), so they are
 * intentionally not part of the translation files — only the control's accessible
 * name is translated.
 */
const LOCALE_LABELS: Record<I18n, { short: string; full: string }> = {
  en: { short: 'EN', full: 'English' },
  zh: { short: 'ZH', full: '中文' }
};

export default function LanguageSwitcher() {
  const intl = useIntl();
  const { i18n, onChangeLocale } = useConfig();
  const locale = SUPPORTED_LOCALES.includes(i18n) ? i18n : 'en';

  const handleChange = (event: SelectChangeEvent<I18n>) => {
    const selectedLocale = SUPPORTED_LOCALES.find((value) => value === event.target.value);
    if (selectedLocale) onChangeLocale(selectedLocale);
  };

  return (
    <Select<I18n>
      value={locale}
      onChange={handleChange}
      renderValue={(value) => LOCALE_LABELS[value].short}
      variant="outlined"
      size="small"
      inputProps={{ 'aria-label': intl.formatMessage({ id: 'header.language.aria' }) }}
      sx={{
        minWidth: 76,
        height: 40,
        bgcolor: 'var(--surface2)',
        boxShadow: 'var(--sh-button)',
        borderRadius: 'var(--r-pill)',
        color: 'var(--ink)',
        '& .MuiSelect-select': { py: 0.5, pl: 1.5, fontSize: 'var(--t-body-size)', fontWeight: 500 },
        '&:hover': { bgcolor: 'var(--menu-hover)' },
        '&:hover .MuiSelect-icon': { color: 'var(--ink2)' }
      }}
    >
      {SUPPORTED_LOCALES.map((value) => (
        <MenuItem key={value} value={value}>
          {LOCALE_LABELS[value].full}
        </MenuItem>
      ))}
    </Select>
  );
}
