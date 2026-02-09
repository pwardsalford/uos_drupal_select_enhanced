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
    options.push({
      value: value === '' ? '_none' : value,
      label: label || (value === '_none' ? '— None —' : value),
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
  const currentValue = isMulti
    ? Array.from(select.selectedOptions).map((o) => o.value)
    : select.value;

  const mountEl = document.createElement('div');
  mountEl.className = 'uos-react-select-mount';
  select.parentNode.insertBefore(mountEl, select);
  select.style.display = 'none';
  select.dataset.uosReactSelect = 'true';

  const root = createRoot(mountEl);
  root.render(
    <ReactSelectWidget
      options={options}
      value={currentValue}
      selectEl={select}
      placeholder="Select..."
      isMulti={isMulti}
    />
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
