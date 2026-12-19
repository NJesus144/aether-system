import './globals.css';
export const metadata = {
  title: 'Aether Codex',
  description: 'Missões diárias, foco e evolução pessoal',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
