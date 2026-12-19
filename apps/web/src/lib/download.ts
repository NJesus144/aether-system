/** Baixa um arquivo gerado no navegador (`download` da V8). */
export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/** Abre o seletor de arquivos do sistema (sem elemento na página, como na V8). */
export function pickFile(accept: string, onPick: (file: File) => void): void {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = accept;
  picker.onchange = () => {
    const file = picker.files?.[0];
    if (file) onPick(file);
  };
  picker.click();
}
