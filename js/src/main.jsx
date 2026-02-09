import './styles.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import ReactSelectWidget from './ReactSelectWidget';

/**
 * Parse options from a native select into a flat list of { value, label }.
 */
function getOptionsFromSelect(select) {
  const options = [];
  const optionEls = select.querySelectorAll('option');
  optionEls.forEach((opt) => {
    const value = opt.value;
    const label = opt.textContent.trim();
    // Skip "- None -" option (value is "_none" or empty, or label contains "None")
    if (value === '_none' || value === '' || label.toLowerCase().includes('none')) {
      return;
    }
    options.push({
      value: value,
      label: label || value,
    });
  });
  return options;
}

function enhanceSelect(wrapper) {
  const select = wrapper.querySelector('select');
  if (!select || select.dataset.uosReactSelect === 'true') return;

  const options = getOptionsFromSelect(select);
  if (options.length === 0) return;

  const isMulti = select.multiple;
  let currentValue;
  
  if (isMulti) {
    // Read the initial order from data attribute (set by Drupal PHP)
    // This contains the order as saved in the node (delta order)
    const initialOrderAttr = select.getAttribute('data-initial-order');
    let savedOrder = [];
    
    if (initialOrderAttr) {
      // Use the saved order from data attribute - this is the correct order
      savedOrder = initialOrderAttr.split(',').filter(v => v !== '' && v !== '_none');
    }
    
    // Get currently selected values (might be in DOM/taxonomy order)
    const selectedValues = Array.from(select.selectedOptions).map((o) => o.value)
      .filter(v => v !== '_none' && v !== '');
    
    // Check if saved order contains the same values (order-independent check)
    const savedSet = new Set(savedOrder);
    const selectedSet = new Set(selectedValues);
    const sameValues = savedOrder.length === selectedValues.length && 
      savedOrder.every(v => selectedSet.has(v)) &&
      selectedValues.every(v => savedSet.has(v));
    
    // Use saved order if it exists and contains the same values
    // This preserves the delta order from Drupal, not the taxonomy/DOM order
    const orderedValues = (savedOrder.length > 0 && sameValues) ? savedOrder : selectedValues;
    
    // Filter out "_none" from multi-select values
    currentValue = orderedValues.filter(v => v !== '_none' && v !== '');
    
    // Reorder the DOM immediately to match the saved/selected order (before React takes over)
    // This ensures the order is preserved when we sync back
    if (currentValue.length > 0) {
      const allOptions = Array.from(select.options);
      const optionMap = new Map();
      allOptions.forEach(opt => optionMap.set(opt.value, opt));
      
      const orderedOptions = [];
      const remainingOptions = [];
      
      // Add selected options in the preserved order
      currentValue.forEach(val => {
        const opt = optionMap.get(val);
        if (opt) orderedOptions.push(opt);
      });
      
      // Add unselected options
      allOptions.forEach(opt => {
        if (!currentValue.includes(opt.value)) {
          remainingOptions.push(opt);
        }
      });
      
      // Reorder DOM to preserve selected order
      while (select.firstChild) {
        select.removeChild(select.firstChild);
      }
      
      [...orderedOptions, ...remainingOptions].forEach(opt => {
        select.appendChild(opt);
      });
      
      // Re-set selected state
      orderedOptions.forEach(opt => opt.selected = true);
      remainingOptions.forEach(opt => opt.selected = false);
      
      // Update data attribute with current order
      select.setAttribute('data-initial-order', currentValue.join(','));
      
      // Re-read selectedOptions now that DOM is reordered
      currentValue = Array.from(select.selectedOptions).map((o) => o.value)
        .filter(v => v !== '_none' && v !== '');
    }
  } else {
    currentValue = select.value;
    // If current value is "_none" or empty, treat it as no selection
    if (currentValue === '_none' || currentValue === '') {
      currentValue = null;
    }
  }

  // Search for label in multiple places:
  // 1. Within wrapper
  let labelEl = wrapper.querySelector(`label[for="${select.id}"]`);
  
  // 2. Parent elements (traverse up to 5 levels)
  if (!labelEl) {
    let parent = wrapper.parentElement;
    let depth = 0;
    while (parent && depth < 5) {
      labelEl = parent.querySelector(`label[for="${select.id}"]`);
      if (labelEl) break;
      parent = parent.parentElement;
      depth++;
    }
  }
  
  // 3. Using document-wide selector as last resort
  if (!labelEl) {
    labelEl = document.querySelector(`label[for="${select.id}"]`);
  }
  
  // Get the label text - this might be empty if label wasn't rendered yet
  const labelText = labelEl ? labelEl.textContent.trim() : '';
  
  // Check if field is required
  const isRequired = select.hasAttribute('required') || 
                     select.required || 
                     (labelEl && (labelEl.classList.contains('form-required') || labelEl.classList.contains('js-form-required')));
  
  // Build label classes
  const labelClasses = ['form-item__label'];
  if (isRequired) {
    labelClasses.push('js-form-required', 'form-required');
  }
  
  // Hide the original label if we found it (we'll replace it with React version)
  if (labelEl) {
    labelEl.style.display = 'none';
  }

  const mountEl = document.createElement('div');
  mountEl.className = 'uos-react-select-mount';
  select.parentNode.insertBefore(mountEl, select);
  
  // Preserve required attribute on hidden select for Drupal validation
  // Don't hide it completely - keep it in DOM but visually hidden so validation can find it
  select.style.position = 'absolute';
  select.style.left = '-9999px';
  select.style.opacity = '0';
  select.style.pointerEvents = 'none';
  select.dataset.uosReactSelect = 'true';
  
  // Ensure required attribute is set if field is required
  if (isRequired) {
    select.setAttribute('required', 'required');
    select.setAttribute('aria-required', 'true');
  }

  const root = createRoot(mountEl);
  root.render(
    <>
      {labelText && <label htmlFor={select.id} className={labelClasses.join(' ')}>{labelText}</label>}
      <ReactSelectWidget
        options={options}
        value={currentValue}
        selectEl={select}
        inputId={select.id}
        placeholder="Select..."
        isMulti={isMulti}
        isRequired={isRequired}
      />
    </>
  );
}

function runEnhancement(context) {
  const root = context || document;
  const wrappers = root.querySelectorAll('[data-uos-react-select="true"], .uos-enhanced-select');
  wrappers.forEach(enhanceSelect);
}

function init() {
  const run = () => runEnhancement(document);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
  // Run again after Drupal behaviors (in case form is built after DOMContentLoaded).
  if (typeof Drupal !== 'undefined' && Drupal.attachBehaviors) {
    setTimeout(run, 0);
    setTimeout(run, 100);
  }
}

// Support Drupal's AJAX: re-run when new content is added.
if (typeof Drupal !== 'undefined' && Drupal.behaviors) {
  Drupal.behaviors.uosReactSelect = {
    attach(context) {
      runEnhancement(context);
    },
  };
}

init();
