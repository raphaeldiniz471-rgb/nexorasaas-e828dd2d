export type CompositionStrategy = {
  id: string;
  layoutMode: 'editorial' | 'immersive' | 'asymmetric' | 'split_screen' | 'full_bleed' | 'typographic' | 'image_first' | 'catalog' | 'mosaic' | 'modular' | 'storytelling' | 'minimal' | 'dense_information' | 'product_led' | 'experience_first';
  containerModel: 'narrow' | 'standard' | 'wide' | 'full_bleed' | 'asymmetric' | 'fluid' | 'editorial' | 'split';
  gridModel: '1_column' | '2_column' | '3_column' | '4_column' | 'masonry' | 'editorial_grid' | 'asymmetric_grid' | 'freeform' | 'horizontal_rail' | 'full_width' | 'nested';
  alignmentModel: 'left' | 'center' | 'right' | 'mixed' | 'asymmetric';
  densityModel: 'low' | 'medium' | 'high' | 'variable';
  rhythmModel: 'slow' | 'fast' | 'dynamic' | 'balanced';
  heroComposition: 'text_first' | 'image_first' | 'full_bleed' | 'split' | 'centered' | 'editorial' | 'product_showcase' | 'statement' | 'minimal' | 'immersive';
  imageComposition: 'background' | 'full_bleed' | 'half_screen' | 'floating' | 'editorial' | 'gallery' | 'mosaic' | 'side_panel' | 'product_stage' | 'immersive';
  typographyGeometry: 'display_dominant' | 'balanced' | 'body_centric';
  sectionComposition: 'list' | 'large_numbered' | 'horizontal_rail' | 'split' | 'image_led' | 'asymmetric' | 'typography';
  whitespaceModel: 'spacious' | 'compact' | 'rhythmic';
  visualFlow: 'linear' | 'staircase' | 'curated_scatter';
  mobileComposition: 'reorder' | 'collapse' | 'horizontal_scroll' | 'full_bleed' | 'simplified' | 'typography_first' | 'image_first';
};

export const COMPOSITION_FAMILIES: Record<string, CompositionStrategy> = {
  EDITORIAL: {
    id: 'EDITORIAL',
    layoutMode: 'editorial',
    containerModel: 'editorial',
    gridModel: 'editorial_grid',
    alignmentModel: 'left',
    densityModel: 'low',
    rhythmModel: 'slow',
    heroComposition: 'editorial',
    imageComposition: 'editorial',
    typographyGeometry: 'display_dominant',
    sectionComposition: 'list',
    whitespaceModel: 'spacious',
    visualFlow: 'linear',
    mobileComposition: 'typography_first',
  },
  IMMERSIVE: {
    id: 'IMMERSIVE',
    layoutMode: 'immersive',
    containerModel: 'full_bleed',
    gridModel: 'freeform',
    alignmentModel: 'center',
    densityModel: 'low',
    rhythmModel: 'slow',
    heroComposition: 'immersive',
    imageComposition: 'full_bleed',
    typographyGeometry: 'display_dominant',
    sectionComposition: 'image_led',
    whitespaceModel: 'spacious',
    visualFlow: 'linear',
    mobileComposition: 'full_bleed',
  },
  PRODUCT_LED: {
    id: 'PRODUCT_LED',
    layoutMode: 'product_led',
    containerModel: 'standard',
    gridModel: '2_column',
    alignmentModel: 'mixed',
    densityModel: 'medium',
    rhythmModel: 'balanced',
    heroComposition: 'product_showcase',
    imageComposition: 'product_stage',
    typographyGeometry: 'balanced',
    sectionComposition: 'split',
    whitespaceModel: 'rhythmic',
    visualFlow: 'linear',
    mobileComposition: 'reorder',
  },
};
