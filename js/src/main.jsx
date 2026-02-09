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
  let currentValue = isMulti
    ? Array.from(select.selectedOptions).map((o) => o.value)
    : select.value;
  
  // If current value is "_none" or empty, treat it as no selection
  if (!isMulti && (currentValue === '_none' || currentValue === '')) {
    currentValue = null;
  } else if (isMulti) {
    // Filter out "_none" from multi-select values
    currentValue = currentValue.filter(v => v !== '_none' && v !== '');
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
  
  // For debugging - log what we found
  console.log('Label search for id:', select.id, 'found:', !!labelEl, 'text:', labelText);
  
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
