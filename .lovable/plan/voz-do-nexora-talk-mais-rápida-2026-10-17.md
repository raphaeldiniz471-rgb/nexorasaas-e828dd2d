# Voz do Nexora Talk mais rápida

## De quem é o sistema
- A voz (Antonio) é gerada pelo serviço de voz da Microsoft (o mesmo do "Ler em voz alta" do Edge). Não é da Nexora.
- A Nexora faz o meio de campo: o servidor da Nexora pede o áudio à Microsoft e entrega pronto ao celular. Nada é instalado no aparelho.
- O serviço é gratuito mas não oficial: pode ficar fora do ar ou ter limites. Se falhar, entra a voz do celular.

## Onde se perde tempo hoje
1. O servidor espera a Microsoft terminar o áudio da frase inteira e só depois envia ao celular.
2. O áudio viaja convertido em texto (base64), ficando cerca de 33% maior.
3. Cada frase abre uma nova conexão com a Microsoft.

## O que melhorar (sem mudar a voz nem a qualidade)
1. **Tocar enquanto gera:** enviar o áudio ao celular em pedaços, conforme a Microsoft for gerando. O som começa antes de a frase terminar de ser gerada.
2. **Enviar o áudio direto:** mandar o MP3 sem converter em texto, para o download ficar menor.
3. **Primeira frase curtinha:** a primeira parte falada fica com até cerca de 60 caracteres, para a voz começar logo. O resto continua tocando em sequência, sem pausas.

Ganho estimado: 0,3 s a 0,7 s a menos antes de a voz começar. Não dá para garantir sem medir no seu celular. A voz continua a mesma (Antonio), na mesma velocidade e com o mesmo conteúdo.

## O que não muda
Saudação, orbe, fundo, conversa invisível, histórico e a voz do celular quando a Microsoft falhar.

## Detalhes técnicos
- Nova rota de servidor com sessão `/api/talk-tts`, que devolve `ReadableStream` com `audio/mpeg` repassando os pedaços binários do WebSocket em `edge-tts.server.ts` (nova função `edgeTtsStream`; `edgeTts` continua igual).
- No front (`jarvis.tsx`), `speakCloud` usa `fetch` com o token da sessão + `MediaSource` (`audio/mpeg`) quando disponível. Sem `MediaSource` (iPhone antigo), cai no `soraSpeak` atual.
- Medir o tempo até o primeiro áudio antes e depois com um script do Playwright e registrar os números.
