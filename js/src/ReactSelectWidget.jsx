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
      // Preserve the order from the value array (which comes from DOM order)
      const valueSet = new Set(value.map(v => String(v)));
      const optionMap = new Map(options.map(o => [String(o.value), o]));
      // Return options in the order they appear in the value array
      return value
        .map(v => optionMap.get(String(v)))
        .filter(Boolean); // Remove any undefined values
    }
    return options.find((o) => String(o.value) === String(value)) || null;
  });

  // Sync value back to the native select so Drupal form submission works.
  useEffect(() => {
    if (!selectEl) return;
    if (isMulti && Array.isArray(selected)) {
      const orderedValues = selected.map((s) => String(s.value));
      
      // Get all options BEFORE modifying the DOM (selectEl.options is a live collection)
      const allOptions = Array.from(selectEl.options);
      
      // Create a map of value to option element
      const optionMap = new Map();
      allOptions.forEach((opt) => {
        optionMap.set(opt.value, opt);
      });
      
      // Get all option elements in the desired order
      const orderedOptions = [];
      const remainingOptions = [];
      
      // First, add options in the selected order
      orderedValues.forEach((val) => {
        const opt = optionMap.get(val);
        if (opt) {
          orderedOptions.push(opt);
        }
      });
      
      // Then add remaining unselected options (in their original order)
      allOptions.forEach((opt) => {
        if (!orderedValues.includes(opt.value)) {
          remainingOptions.push(opt);
        }
      });
      
      // Reorder the option elements in the DOM
      // Remove all options first
      while (selectEl.firstChild) {
        selectEl.removeChild(selectEl.firstChild);
      }
      
      // Add them back in the correct order (selected first, in order)
      [...orderedOptions, ...remainingOptions].forEach((opt) => {
        selectEl.appendChild(opt);
      });
      
      // Set selected state - explicitly set selected for ordered options
      orderedOptions.forEach((opt) => {
        opt.selected = true;
      });
      
      // Explicitly unselect remaining options (in case they were previously selected)
      remainingOptions.forEach((opt) => {
        opt.selected = false;
      });
      
      // Store the order in a data attribute - this preserves order for form submission
      selectEl.setAttribute('data-selected-order', orderedValues.join(','));
      
      // Create/update hidden inputs to explicitly store order for Drupal form processing
      // This ensures Drupal processes values in the correct delta order
      const form = selectEl.closest('form');
      if (form) {
        // Derive the base field name from the select's name
        // For handlesMultipleValues widgets, name is typically: field_name[0][value][]
        let baseFieldName = selectEl.name;
        
        // Handle different name patterns:
        if (baseFieldName.includes('[0][value]')) {
          // Pattern: field_name[0][value][] -> extract field_name
          baseFieldName = baseFieldName.replace(/\[0\]\[value\]\[\]$/, '');
        } else if (baseFieldName.endsWith('[]')) {
          // Pattern: field_name[] -> extract field_name
          baseFieldName = baseFieldName.replace(/\[\]$/, '');
        }
        
        // Remove any existing order inputs for this field
        const existingOrderInputs = form.querySelectorAll(`input[name^="${baseFieldName}_order["]`);
        existingOrderInputs.forEach(input => input.remove());
        
        // Create hidden inputs with explicit delta indices
        // These will be accessible in PHP as $form_state->getValue()['field_name_order']
        // Place them inside the form, ideally near the select element
        const container = selectEl.closest('.form-item, .js-form-item, .uos-enhanced-select') || selectEl.parentNode;
        
        orderedValues.forEach((value, index) => {
          const hiddenInput = document.createElement('input');
          hiddenInput.type = 'hidden';
          hiddenInput.name = `${baseFieldName}_order[${index}]`;
          hiddenInput.value = value;
          hiddenInput.setAttribute('data-uos-order-input', 'true');
          // Insert in the container (form-item wrapper or parent)
          container.appendChild(hiddenInput);
        });
      }
    } else if (selected) {
      selectEl.value = selected.value;
    } else {
      // Clear selection - set to empty string
      selectEl.value = '';
    }
    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
  }, [selected, isMulti, selectEl]);

  // Ensure order is preserved on form submit by reading from selectedOptions
  useEffect(() => {
    if (!selectEl || !isMulti) return;
    
    const form = selectEl.closest('form');
    if (!form) return;
    
    const ensureOrder = () => {
      if (!Array.isArray(selected) || selected.length === 0) return;
      
      const desiredOrder = selected.map(s => String(s.value));
      
      // Check data attribute first (most reliable source of truth)
      const dataOrderAttr = selectEl.getAttribute('data-selected-order');
      const dataOrder = dataOrderAttr ? dataOrderAttr.split(',') : [];
      
      // Use data attribute order if it matches selected values, otherwise use React state order
      const orderToUse = dataOrder.length > 0 && 
        JSON.stringify(dataOrder.sort()) === JSON.stringify(desiredOrder.sort())
        ? dataOrder 
        : desiredOrder;
      
      const currentSelected = Array.from(selectEl.selectedOptions).map(opt => opt.value);
      
      // Only reorder if the order doesn't match
      if (JSON.stringify(currentSelected) !== JSON.stringify(orderToUse)) {
        // Reorder options to match desired order
        const allOptions = Array.from(selectEl.options);
        const optionMap = new Map();
        allOptions.forEach(opt => optionMap.set(opt.value, opt));
        
        const orderedOptions = [];
        const remainingOptions = [];
        
        orderToUse.forEach(val => {
          const opt = optionMap.get(val);
          if (opt) orderedOptions.push(opt);
        });
        
        allOptions.forEach(opt => {
          if (!orderToUse.includes(opt.value)) {
            remainingOptions.push(opt);
          }
        });
        
        // Reorder DOM
        while (selectEl.firstChild) {
          selectEl.removeChild(selectEl.firstChild);
        }
        
        [...orderedOptions, ...remainingOptions].forEach(opt => {
          selectEl.appendChild(opt);
        });
        
        orderedOptions.forEach(opt => opt.selected = true);
        remainingOptions.forEach(opt => opt.selected = false);
        
        // Update data attribute with the order we're using
        selectEl.setAttribute('data-selected-order', orderToUse.join(','));
      }
    };
    
    // Handle form submit - run early in capture phase
    const handleSubmit = (e) => {
      ensureOrder();
    };
    
    // Also handle beforeunload as a backup
    const handleBeforeUnload = () => {
      ensureOrder();
    };
    
    form.addEventListener('submit', handleSubmit, true);
    window.addEventListener('beforeunload', handleBeforeUnload);
    
    return () => {
      form.removeEventListener('submit', handleSubmit, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [selectEl, isMulti, selected]);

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
