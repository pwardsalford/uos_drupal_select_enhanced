<?php

namespace Drupal\uos_select_enhanced\Plugin\Field\FieldWidget;

use Drupal\Core\Field\Attribute\FieldWidget;
use Drupal\Core\Field\FieldItemListInterface;
use Drupal\Core\Field\Plugin\Field\FieldWidget\OptionsSelectWidget;
use Drupal\Core\Form\FormStateInterface;
use Drupal\Core\StringTranslation\TranslatableMarkup;

/**
 * Plugin implementation of the 'entity_reference_enhanced_select' widget.
 *
 * Same as the core "Select list" widget but uses the enhanced_select form
 * element. Available for entity reference and taxonomy reference fields.
 */
#[FieldWidget(
  id: 'entity_reference_enhanced_select',
  label: new TranslatableMarkup('Enhanced select list'),
  description: new TranslatableMarkup('A select list using the enhanced select element.'),
  field_types: [
    'entity_reference',
    'uos_taxonomy_reference',
  ],
  multiple_values: TRUE,
)]
class EntityReferenceEnhancedSelectWidget extends OptionsSelectWidget {

  /**
   * {@inheritdoc}
   */
  public function formElement(FieldItemListInterface $items, $delta, array $element, array &$form, FormStateInterface $form_state) {
    $element = parent::formElement($items, $delta, $element, $form, $form_state);

    // Use enhanced_select only when the provider module is enabled.
    if (\Drupal::moduleHandler()->moduleExists('uos_form_select_filter')) {
      if (isset($element['#type']) && $element['#type'] === 'select') {
        $element['#type'] = 'enhanced_select';
      }
      if (isset($element['value']['#type']) && $element['value']['#type'] === 'select') {
        $element['value']['#type'] = 'enhanced_select';
      }
    }

    // Add custom wrapper with BEM classes for theming (template + markup).
    $element['#theme_wrappers'][] = 'uos_enhanced_select_wrapper';

    // Attach React Select (clearable, searchable) enhancement.
    $element['#attached']['library'][] = 'uos_select_enhanced/react_select';

    // Store the initial order in a data attribute for multi-select fields
    // This preserves the order when loading saved values
    // Read directly from $items to ensure delta order is preserved
    if (!empty($element['#multiple'])) {
      $ordered_values = [];
      foreach ($items as $item) {
        $value = $item->{$this->column};
        // Skip empty/null values but preserve order
        if ($value !== '' && $value !== '_none' && $value !== NULL) {
          $ordered_values[] = $value;
        }
      }
      if (!empty($ordered_values)) {
        $element['#attributes']['data-initial-order'] = implode(',', $ordered_values);
      }
    }

    return $element;
  }

  /**
   * {@inheritdoc}
   */
  public function massageFormValues(array $values, array $form, FormStateInterface $form_state) {
    // For multi-select fields, preserve order from hidden order inputs
    $field_name = $this->fieldDefinition->getName();
    $order_key = $field_name . '_order';
    
    // Check for hidden order inputs (created by JavaScript)
    // These are stored as field_name_order[0], field_name_order[1], etc.
    // HTML form inputs submit at top level, so check both processed values and user input
    $order_values = NULL;
    $key_exists = FALSE;
    
    // Try from user input first (raw form submission - most reliable)
    $user_input = $form_state->getUserInput();
    if (isset($user_input[$order_key]) && is_array($user_input[$order_key])) {
      $order_values = $user_input[$order_key];
      $key_exists = TRUE;
    }
    
    // Also try from processed values (respecting form parents if nested)
    if (!$key_exists) {
      $form_parents = $form['#parents'] ?? [];
      $order_path = array_merge($form_parents, [$order_key]);
      $order_values = \Drupal\Component\Utility\NestedArray::getValue($form_state->getValues(), $order_path, $key_exists);
    }
    
    if ($key_exists && is_array($order_values) && !empty($order_values)) {
      // Sort by array keys to ensure order (0, 1, 2, ...)
      ksort($order_values);
      
      // Get values in the order specified by hidden inputs
      $ordered_values = [];
      foreach ($order_values as $target_id) {
        if ($target_id !== '' && $target_id !== '_none' && $target_id !== NULL) {
          $ordered_values[] = ['target_id' => $target_id];
        }
      }
      
      if (!empty($ordered_values)) {
        return $ordered_values;
      }
    }
    
    // Fall back: try to preserve order from the select values themselves
    // For handlesMultipleValues widgets, values structure is: [0 => ['value' => [1,2,3]]]
    foreach ($values as $delta => $value) {
      if (isset($value['value']) && is_array($value['value'])) {
        // Multi-select: preserve order from array (PHP preserves insertion order)
        $ordered_values = [];
        foreach ($value['value'] as $target_id) {
          if ($target_id !== '' && $target_id !== '_none' && $target_id !== NULL) {
            $ordered_values[] = ['target_id' => $target_id];
          }
        }
        return $ordered_values;
      }
    }
    
    // Fall back to parent implementation
    return parent::massageFormValues($values, $form, $form_state);
  }

}
