/**
 * NEXORA — extrator de corpo de função para gates estáticos.
 *
 * Fonte única: os gates de autoridade (adapter, rollback) precisam ler o corpo
 * real do executor. Parâmetros com objetos inline (`args: { ... }`) e anotações
 * de retorno genéricas (`: Promise<{ ... }>`) não podem ser confundidos com o
 * corpo — caso contrário o gate audita o texto errado e bloqueia código válido.
 */
export function extractExportedAsyncFunctionBody(src, name) {
    const re = new RegExp(`export\\s+async\\s+function\\s+${name}\\s*\\(`);
    const m = re.exec(src);
    if (!m)
        return null;
    // 1) Fecha a lista de parâmetros com parênteses balanceados.
    let p = src.indexOf("(", m.index);
    if (p < 0)
        return null;
    let paren = 0;
    for (; p < src.length; p++) {
        if (src[p] === "(")
            paren++;
        else if (src[p] === ")") {
            paren--;
            if (paren === 0)
                break;
        }
    }
    if (p >= src.length)
        return null;
    // 2) Pula a anotação de retorno até o `{` do corpo.
    let angle = 0;
    let i = p + 1;
    for (; i < src.length; i++) {
        const c = src[i];
        if (c === "<")
            angle++;
        else if (c === ">")
            angle = Math.max(0, angle - 1);
        else if (c === "{" && angle === 0)
            break;
    }
    if (i >= src.length)
        return null;
    // 3) Corpo com chaves balanceadas.
    const start = i;
    let depth = 0;
    for (; i < src.length; i++) {
        const c = src[i];
        if (c === "{")
            depth++;
        else if (c === "}") {
            depth--;
            if (depth === 0)
                return src.slice(start + 1, i);
        }
    }
    return null;
}
