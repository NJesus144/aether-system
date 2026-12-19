import { Icon } from '@/components/aether/icons';
import { attributeLabel, attributeName } from '../format';

/** `attrChip` da V8: o atributo que a quest rende (`+1 INT`). Sem atributo, não mostra nada. */
export function AttrChip({ attribute }: { attribute: string | null }) {
  if (attribute !== 'STR' && attribute !== 'INT' && attribute !== 'FE') return null;
  return (
    <span className={`attrChip attr-${attribute}`} title={attributeName(attribute)}>
      <Icon name={attribute} />
      +1 {attributeLabel(attribute)}
    </span>
  );
}
