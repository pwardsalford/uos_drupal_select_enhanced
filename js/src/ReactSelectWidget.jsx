import React, { useState, useEffect } from 'react';
import Select, { components } from 'react-select';
import {
  SortableContainer,
  SortableElement,
  SortableHandle,
} from 'react-sortable-hoc';

/**
 * Helper function to move items in an array.
 */
function arrayMove(array, from, to) {
  const slicedArray = array.slice();
  slicedArray.splice(
    to < 0 ? array.length + to : to,
    0,
    slicedArray.splice(from, 1)[0]
  );
  return slicedArray;
}

/**
 * Sortable MultiValue component - prevents menu toggle when dragging.
 */
const SortableMultiValue = SortableElement((props) => {
  const onMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const innerProps = { ...props.innerProps, onMouseDown };
  return <components.MultiValue {...props} innerProps={innerProps} />;
});

/**
 * Sortable MultiValueLabel component - provides drag handle.
 */
const SortableMultiValueLabel = SortableHandle((props) => (
  <components.MultiValueLabel {...props} />
));

/**
 * Sortable Select container wrapper.
 */
const SortableSelect = SortableContainer(Select);

/**
 * React Select widget: clearable and searchable.
 * Syncs the selected value back to the native Drupal select (hidden) for form submission.
 * Supports drag-and-drop sorting for multi-select fields.
 */
export default function ReactSelectWidget({
  options,
  value,
  selectEl,
  inputId,
  placeholder,
  isMulti = false,
  isRequired = false,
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
      // Clear selection - set to empty string
      selectEl.value = '';
    }
    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
  }, [selected, isMulti, selectEl]);

  const handleChange = (newValue) => {
    setSelected(newValue);
  };

  // Handle sort end for multi-select
  const onSortEnd = ({ oldIndex, newIndex }) => {
    if (!isMulti || !Array.isArray(selected)) return;
    const newValue = arrayMove(selected, oldIndex, newIndex);
    setSelected(newValue);
  };

  // Sync validation state from hidden select to react-select
  const [hasError, setHasError] = useState(false);
  
  useEffect(() => {
    if (!selectEl) return;
    
    // Check if select has error (Drupal adds form-item--error class and error message)
    const checkError = () => {
      const formItem = selectEl.closest('.form-item, .js-form-item');
      if (!formItem) {
        setHasError(false);
        return;
      }
      
      // Check for error message element (most reliable indicator of active error)
      const hasErrorMessage = formItem.querySelector('.form-item__error-message') !== null;
      
      // Check for error classes on form-item wrapper (Claro uses form-item--error)
      const hasFormItemError = formItem.classList.contains('form-item--error') || 
                               formItem.classList.contains('error');
      
      // Check for error class directly on select element
      const hasSelectError = selectEl.classList.contains('error');
      
      // Show error if there's an error message OR error classes
      // Error message is the most reliable indicator
      const hasError = hasErrorMessage || hasFormItemError || hasSelectError;
      
      setHasError(hasError);
    };
    
    // Check initially (should be false unless there's already an error)
    checkError();
    
    // Listen for DOM changes (Drupal adds error classes after validation)
    const observer = new MutationObserver(checkError);
    const formItem = selectEl.closest('.form-item, .js-form-item');
    if (formItem) {
      observer.observe(formItem, {
        attributes: true,
        attributeFilter: ['class'],
        childList: true,
        subtree: true,
      });
    }
    
    // Also listen for form validation events
    const form = selectEl.closest('form');
    if (form) {
      form.addEventListener('invalid', checkError, true);
      form.addEventListener('submit', (e) => {
        // Check after a short delay to allow Drupal to add error classes
        setTimeout(checkError, 100);
      });
    }
    
    return () => {
      observer.disconnect();
      if (form) {
        form.removeEventListener('invalid', checkError, true);
      }
    };
  }, [selectEl]);

  // Common Select props
  const selectProps = {
    className: `uos-react-select-container ${hasError ? 'error' : ''}`,
    classNamePrefix: 'uos-react-select',
    inputId: inputId,
    value: selected,
    onChange: handleChange,
    options: options,
    isClearable: true,
    isSearchable: true,
    isMulti: isMulti,
    placeholder: placeholder || 'Select...',
    noOptionsMessage: () => 'No options',
    'aria-required': isRequired ? 'true' : undefined,
    required: isRequired,
  };

  // Use SortableSelect for multi-select, regular Select for single select
  if (isMulti) {
    return (
      <div className={`uos-react-select ${hasError ? 'error' : ''}`}>
        <SortableSelect
          {...selectProps}
          useDragHandle
          axis="xy"
          onSortEnd={onSortEnd}
          distance={4}
          getHelperDimensions={({ node }) => node.getBoundingClientRect()}
          components={{
            MultiValue: SortableMultiValue,
            MultiValueLabel: SortableMultiValueLabel,
          }}
          closeMenuOnSelect={false}
        />
      </div>
    );
  }

  return (
    <div className={`uos-react-select ${hasError ? 'error' : ''}`}>
      <Select {...selectProps} />
    </div>
  );
}
