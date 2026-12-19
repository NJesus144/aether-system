/**
 * Blocos de interface do Aether. Cada um gera exatamente a marcação (tags e classes) dos
 * helpers da V8 em `.docs/reference/aether-codex/web/src/interface.js`, para o CSS original
 * valer sem ajustes. Telas novas devem montar a interface com estes blocos.
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useSound } from '@/features/sound/sound-provider';
import { Icon, type IconName } from './icons';

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & { children?: ReactNode };

/** `btn` da V8: com `tip`, vira title + aria-label. */
export function Btn({ tip, className = '', children, ...rest }: ButtonProps & { tip?: string }) {
  return (
    <button type="button" className={className} title={tip} aria-label={tip} {...rest}>
      {children}
    </button>
  );
}

export function Primary(props: ButtonProps) {
  return <Btn {...props} className={`primary ${props.className ?? ''}`.trim()} />;
}

export function Minor(props: ButtonProps) {
  return <Btn {...props} className={`minor ${props.className ?? ''}`.trim()} />;
}

/** `ib` da V8: botão só com ícone e rótulo acessível obrigatório. */
export function IconButton({
  icon,
  tip,
  className = '',
  ...rest
}: ButtonProps & { icon: IconName; tip: string }) {
  return (
    <Btn tip={tip} className={`ico ${className}`.trim()} {...rest}>
      <Icon name={icon} />
    </Btn>
  );
}

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`row ${className}`.trim()}>{children}</div>;
}

/** `mut`: texto secundário. */
export function Mut({ children }: { children: ReactNode }) {
  return <small>{children}</small>;
}

export function Heading({ icon, children }: { icon?: IconName; children: ReactNode }) {
  return (
    <h2>
      {icon && <Icon name={icon} />}
      {children}
    </h2>
  );
}

/** `panel`: cartão azul translúcido com título, ferramentas à direita e conteúdo. */
export function Panel({
  title,
  icon,
  tools,
  className = '',
  children,
}: {
  title?: ReactNode;
  icon?: IconName;
  tools?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section className={`box ${className}`.trim()}>
      <div className="inner">
        {title && (
          <Row className="heading">
            <Heading icon={icon}>{title}</Heading>
            {tools}
          </Row>
        )}
        {children}
      </div>
    </section>
  );
}

/** `line`: rótulo à esquerda, valor em negrito à direita. */
export function Line({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <Row className="line">
      <span>{label}</span>
      <b>{value}</b>
    </Row>
  );
}

/** `bar`: trilho de progresso (0–100). */
export function Track({ value, color }: { value: number; color?: string }) {
  return (
    <div className="track">
      <i style={{ width: `${Math.min(100, value)}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {children}
      {action}
    </div>
  );
}

export function Fold({
  name,
  open,
  children,
}: {
  name: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open}>
      <summary>{name}</summary>
      {children}
    </details>
  );
}

export function Field({ name, children }: { name: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span>{name}</span>
      {children}
    </label>
  );
}

/** `grid`: campos em grade. */
export function Fields({ children }: { children: ReactNode }) {
  return <div className="fields">{children}</div>;
}

export function Tick({
  checked,
  onChange,
  disabled,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {children}
    </label>
  );
}

export function Buttons({ children }: { children: ReactNode }) {
  return <div className="buttons">{children}</div>;
}

export function Tabs({
  labels,
  current,
  onChange,
}: {
  labels: readonly string[];
  current: number;
  onChange: (index: number) => void;
}) {
  const { play } = useSound();
  return (
    <div className="tabs">
      {labels.map((label, i) => (
        <Btn
          key={label}
          className={current === i ? 'on' : ''}
          onClick={() => {
            // Trocar de aba toca o som de navegação (`ctx.tabs` da V8).
            if (i !== current) play('navigate');
            onChange(i);
          }}
        >
          {label}
        </Btn>
      ))}
    </div>
  );
}

/** `statStrip`: faixa de indicadores (nome, valor, observação). */
export function Metrics({
  items,
}: {
  items: Array<[name: ReactNode, value: ReactNode, sub?: ReactNode]>;
}) {
  return (
    <div className="metrics">
      {items.map(([name, value, sub], i) => (
        <div key={i}>
          <small>{name}</small>
          <strong>{value}</strong>
          {sub ? <small>{sub}</small> : null}
        </div>
      ))}
    </div>
  );
}
