// Contorno para um bug do plugin do @nestjs/swagger 12: em pastas com acento (ex.: "Área de Trabalho"),
// o TypeScript escreve o caminho dos imports com escapes Unicode (barra invertida + u00C1) e o plugin gera imports quebrados
// no dist. Este embrulho desfaz os escapes antes de o plugin ler os tipos. Remova quando o
// @nestjs/swagger corrigir (troque o "name" em nest-cli.json de volta para "@nestjs/swagger").
const swagger = require('@nestjs/swagger/plugin');

const unescapeUnicode = (text) =>
  text.replace(/\\+u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));

function forward(target, prop) {
  const value = Reflect.get(target, prop, target);
  return typeof value === 'function' ? value.bind(target) : value;
}

function wrapChecker(checker) {
  return new Proxy(checker, {
    get(target, prop) {
      if (prop === 'typeToString') {
        return (...args) => unescapeUnicode(target.typeToString(...args));
      }
      return forward(target, prop);
    },
  });
}

function wrapProgram(program) {
  return new Proxy(program, {
    get(target, prop) {
      if (prop === 'getTypeChecker') return () => wrapChecker(target.getTypeChecker());
      return forward(target, prop);
    },
  });
}

module.exports = {
  before: (options, program) => swagger.before(options, program && wrapProgram(program)),
  ReadonlyVisitor: swagger.ReadonlyVisitor,
};
