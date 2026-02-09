import React, { useState, useEffect } from 'react';
import Select from 'react-select';

/**
 * React Select widget: clearable and searchable.
 * Syncs the selected value back to the native Drupal select (hidden) for form submission.
 */
export default function ReactSelectWidget({
  options,
  value,
  selectEl,
  inputId,
  placeholder,
  isMulti = false,
}) {
  const [selected, setSelected] = useState(() => {
    if (isMulti && Array.isArray(value)) {
      return options.filter((o) => value.includes(String(o.value)));
    }
    return options.find((o) => String(o.value) === String(value)) || null;
  });

  // Sync value back to the native select so Drupal form submission works.
  useEffect(() => {
    if (!selectEl) return;
    if (isMulti && Array.isArray(selected)) {
      const vals = selected.map((s) => s.value);
      Array.from(selectEl.options).forEach((opt) => {
        opt.selected = vals.includes(opt.value);
      });
    } else if (selected) {
      selectEl.value = selected.value;
    } else {
      selectEl.value = selectEl.multiple ? '' : (selectEl.querySelector('option[value="_none"]') ? '_none' : '');
    }
    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
  }, [selected, isMulti, selectEl]);

  const handleChange = (newValue) => {
    setSelected(newValue);
  };

  return (
    <div className="uos-react-select">
      <Select
        className="uos-react-select-container"
        classNamePrefix="uos-react-select"
        inputId={inputId}
        value={selected}
        onChange={handleChange}
        options={options}
        isClearable={true}
        isSearchable={true}
        isMulti={isMulti}
        placeholder={placeholder || 'Select...'}
        noOptionsMessage={() => 'No options'}
      />
    </div>
  );
}
