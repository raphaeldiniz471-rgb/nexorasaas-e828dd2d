import { describe, expect, it } from 'vitest';
import { readShowcase, mapShowcasePhotos } from './showcase';
import { renderShowcase } from './showcase-render';
import { runEngineV2 } from '../index';
import { detectAppKind } from '../apps';
import { formatUserAssetsBlock } from '../../user-assets';

export const showcasePrompt = `Crie um site chamado "Coleção Signature Imóveis".
Vitrine premium. Tema dark.
Todos os imóveis são entregues 100% MOBILIADOS E DECORADOS.
OS 3 IMÓVEIS EM DESTAQUE:

1. Imóvel 1: Mansão Contemporânea Sunset (Foto 1 - Fachada Moderna)
   - Preço de Locação: R$ 10.000 / mês
   - Preço de Compra: R$ 300.000
   - Destaques: Totalmente mobiliada, pé-direito duplo de 6 metros, 3 suítes master, automação residencial e garagem para 4 veículos.

2. Imóvel 2: Sky Residence Panoramic (Foto 2 - Sala Integrada)
   - Preço de Locação: R$ 20.000 / mês
   - Preço de Compra: R$ 500.000
   - Destaques: 100% mobiliado, 4 suítes, varanda gourmet, adega climatizada e 3 vagas livres.

3. Imóvel 3: Villa Resort Privativa (Foto 3 - Piscina e Gourmet)
   - Preço de Locação: R$ 30.000 / mês
   - Preço de Compra: R$ 700.000
   - Destaques: Porteira fechada, 5 suítes, piscina aquecida, home cinema e academia privativa.

SEÇÕES OBRIGATÓRIAS:
- Botão "Agendar Visita Exclusiva" e "Falar com Corretor Especialista".
- Seletor interativo Aluguel e Compra.`;
const photos = ['https://example.test/one.jpg', 'https://example.test/two.jpg', 'https://example.test/three.jpg'];
const spec = () => { const s = readShowcase(showcasePrompt); if (!s) throw new Error('Leitura recusada'); return s; };
describe('Vitrine de site — estrutura e anexos', () => {
  it('lê os três nomes, mobiliário e comodidades sem inventar dados', () => {
    const s = spec();
    expect(s.items.map(x => x.name)).toEqual(['Mansão Contemporânea Sunset','Sky Residence Panoramic','Villa Resort Privativa']);
    expect(s.statements).toEqual(['Todos os imóveis são entregues 100% MOBILIADOS E DECORADOS']);
    expect(s.items[2]?.features).toContain('Piscina aquecida');
  });
  it('preserva os seis preços e o período mensal', () => {
    expect(spec().items.map(x => x.prices.map(p => p.value))).toEqual([[10000,300000],[20000,500000],[30000,700000]]);
    expect(spec().items.every(x => x.prices[0]?.period === 'mês')).toBe(true);
    expect(spec().modes).toEqual(['rent','sale']);
  });
  it('vitrine de imóveis não vira loja nem aplicativo', () => {
    expect(detectAppKind(showcasePrompt)).toBeNull();
    const r = runEngineV2({prompt: showcasePrompt, userImages: photos});
    expect(r.ok).toBe(true); expect(r.stages).toContain('site:showcase');
  });
  it('respeita Foto 2/Fotо 1 mesmo em ordem inversa', () => {
    const items = spec().items.map((x,i) => ({...x, photo: [1,0,2][i] ?? null}));
    expect(mapShowcasePhotos(items,photos)).toEqual([photos[1],photos[0],photos[2]]);
  });
  it('não troca foto explicitamente ausente por outra disponível', () => {
    expect(mapShowcasePhotos(spec().items,[photos[0] ?? ''])).toEqual([photos[0],null,null]);
  });
  it('usa ordem dos anexos quando não há referência de foto', () => {
    expect(mapShowcasePhotos(spec().items.map(x => ({...x,photo:null})), photos)).toEqual(photos);
  });
  it('ignora URLs de banco quando não foram anexadas', () => {
    const r = runEngineV2({prompt:showcasePrompt,images:photos});
    expect(r.ok).toBe(true); if(r.ok) expect(r.html).not.toContain('example.test');
  });
  it('o bloco técnico de anexos não cria itens nem aparece como texto', () => {
    const r = runEngineV2({prompt:showcasePrompt+formatUserAssetsBlock(photos),userImages:photos});
    expect(r.ok).toBe(true); if(r.ok) { expect(r.html).toContain(photos[2]); expect(r.html).not.toContain('USO OBRIGATÓRIO'); }
  });
  it('não promete contato sem número, e-mail ou telefone', () => {
    const h = renderShowcase(spec(),{brand:'Coleção',userImages:photos});
    expect(h).not.toContain('wa.me'); expect(h).not.toContain('id="contato"');
  });
  it('contato real inclui o nome do imóvel na mensagem', () => {
    const h = renderShowcase(spec(),{brand:'Coleção',contact:{whatsapp:'5511999999999'}});
    expect(h).toContain('https://wa.me/5511999999999?text=');
    expect(h).toContain(encodeURIComponent('Agendar Visita Exclusiva: Mansão Contemporânea Sunset'));
  });
  it('mantém SaaS, loja e aplicativo no caminho existente', () => {
    for(const type of ['SaaS','aplicativo','loja com carrinho']) expect(readShowcase(showcasePrompt.replace('um site',`um ${type}`))).toBeNull();
  });
  it('recusa imagem executável e escapa conteúdo do dono', () => {
    expect(mapShowcasePhotos(spec().items,['javascript:alert(1)'])).toEqual([null,null,null]);
    const h = renderShowcase({...spec(),brand:'<script>alert(1)</script>'},{brand:'Coleção'});
    expect(h).not.toContain('<script>'); expect(h).toContain('&lt;script&gt;');
  });
  it('sem dados suficientes mantém o criador de site existente', () => {
    expect(readShowcase('Crie um site para imobiliária')).toBeNull();
    expect(runEngineV2({prompt:'Crie um site chamado "Imobiliária"'}).stages).not.toContain('site:showcase');
  });
});

describe('Vitrine de site — acabamento, movimento e seletor', () => {
  const contact = { whatsapp: '5511999990000' };
  const html = (p = showcasePrompt, c: { whatsapp?: string } | null = contact) => { const s = readShowcase(p); if (!s) throw new Error('Leitura recusada'); return renderShowcase(s, { brand: 'Coleção', userImages: photos, contact: c }); };
  it('seletor Aluguel/Compra só existe quando todo item tem as duas modalidades', () => {
    const h = html();
    expect(h).toContain('data-mode-set="rent" aria-pressed="true">Aluguel<');
    expect(h).toContain('data-mode-set="sale" aria-pressed="false">Compra<');
    const semCompra = showcasePrompt.replace('   - Preço de Compra: R$ 500.000\n', '');
    expect(readShowcase(semCompra)?.modes).toEqual([]);
    expect(html(semCompra)).not.toContain('<div class="nx-sc-toggle"');
  });
  it('sem script os dois preços continuam visíveis e o seletor nasce oculto', () => {
    const h = html().replace(/<script[\s\S]*?<\/script>/g, '');
    expect(h).toMatch(/<div class="nx-sc-toggle"[^>]* hidden>/);
    expect(h).not.toMatch(/<div class="nx-sc-price"[^>]* hidden/);
    expect(h).toContain('data-text="R$ 10.000 / mês"');
    expect(h).toContain('data-text="R$ 700.000"');
  });
  it('movimento é padrão, respeita redução de movimento e desliga com "sem animações"', () => {
    const on = html();
    expect(on).toContain('@media(prefers-reduced-motion:no-preference)');
    expect(on).not.toContain('data-motion="off"');
    const off = html(`${showcasePrompt}\nSem animações.`);
    expect(off).toContain('data-motion="off"');
    expect(off).not.toContain('@keyframes');
  });
  it('cor de destaque só muda quando o dono escreve em #rrggbb', () => {
    expect(html()).not.toContain('style="--acc:');
    expect(html(`${showcasePrompt}\nCor de destaque #0A84FF.`)).toContain('style="--acc:#0a84ff;--acc-fg:#ffffff"');
    expect(html(`${showcasePrompt}\nCor de destaque #FFD700.`)).toContain('--acc-fg:#14110a');
  });
  it('botões de contato carregam a mensagem base do imóvel; sem contato não há mensagem', () => {
    expect(html()).toContain('data-msg="Agendar Visita Exclusiva: Sky Residence Panoramic"');
    expect(html(showcasePrompt, null)).not.toContain('data-msg=');
  });
  it('entrega pelo motor mantém script e acabamento', () => {
    const r = runEngineV2({ prompt: `${showcasePrompt}\nWhatsApp: (11) 99999-0000`, projectName: 'Novo projeto', userImages: photos });
    expect(r.ok && r.stages.includes('site:showcase')).toBe(true);
    expect(r.ok ? r.html : '').toContain('id="nx-showcase-js"');
  });
});
