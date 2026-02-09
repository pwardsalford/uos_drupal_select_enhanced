<?php

namespace Drupal\uos_select_enhanced\Plugin\Field\FieldType;

use Drupal\Core\Field\Plugin\Field\FieldType\EntityReferenceItem;
use Drupal\Core\Field\FieldStorageDefinitionInterface;
use Drupal\Core\Form\FormStateInterface;
use Drupal\Core\StringTranslation\TranslatableMarkup;
use Drupal\Core\Field\Attribute\FieldType;

/**
 * Defines the 'taxonomy reference' entity field type.
 *
 * Replicates the Reference field type for taxonomies: references taxonomy
 * terms only, with the same storage and behavior as entity_reference.
 *
 * @internal
 */
#[FieldType(
  id: "uos_taxonomy_reference",
  label: new TranslatableMarkup("Reference (taxonomy)"),
  description: new TranslatableMarkup("An entity field containing a taxonomy term reference."),
  category: "reference",
  default_widget: "entity_reference_autocomplete",
  default_formatter: "entity_reference_label",
  list_class: \Drupal\Core\Field\EntityReferenceFieldItemList::class,
)]
class TaxonomyReferenceItem extends EntityReferenceItem {

  /**
   * {@inheritdoc}
   */
  public static function defaultStorageSettings() {
    return [
      'target_type' => 'taxonomy_term',
    ] + parent::defaultStorageSettings();
  }

  /**
   * {@inheritdoc}
   */
  public static function defaultFieldSettings() {
    return [
      'handler' => 'default:taxonomy_term',
      'handler_settings' => [],
    ] + parent::defaultFieldSettings();
  }

  /**
   * {@inheritdoc}
   */
  public static function storageSettingsSummary(FieldStorageDefinitionInterface $storage_definition): array {
    $summary = parent::storageSettingsSummary($storage_definition);
    // Replace the generic "Reference type" with taxonomy-specific label.
    $target_type_info = \Drupal::entityTypeManager()->getDefinition('taxonomy_term');
    return [
      new TranslatableMarkup('Reference type: @entity_type', [
        '@entity_type' => $target_type_info->getLabel(),
      ]),
    ];
  }

  /**
   * {@inheritdoc}
   */
  public function storageSettingsForm(array &$form, FormStateInterface $form_state, $has_data) {
    // Lock target type to taxonomy_term; do not allow changing it.
    $element['target_type'] = [
      '#type' => 'value',
      '#value' => 'taxonomy_term',
    ];
    $element['info'] = [
      '#markup' => $this->t('This field references taxonomy terms.'),
      '#prefix' => '<p>',
      '#suffix' => '</p>',
    ];
    return $element;
  }

  /**
   * {@inheritdoc}
   */
  public static function getPreconfiguredOptions() {
    return [
      'taxonomy_term' => [
        'label' => new TranslatableMarkup('Taxonomy term'),
        'field_storage_config' => [
          'settings' => [
            'target_type' => 'taxonomy_term',
          ],
        ],
      ],
    ];
  }

}
