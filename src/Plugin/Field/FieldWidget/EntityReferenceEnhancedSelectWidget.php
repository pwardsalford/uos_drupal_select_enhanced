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

    return $element;
  }

}
