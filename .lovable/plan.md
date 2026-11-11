# Criar o ChefCraft Gourmet completo, com fotos, e publicar

## O que será feito
1. Publicar o Nexora para o link público usar o construtor novo (abas exatas, tempo/porções, painel de culinária, modo cozinha).
2. Criar o ChefCraft Gourmet pelo fluxo real do Criador, na sua conta, com o prompt de teste:
   - capa e fotos por categoria geradas pela IA (Carnes Nobres, Massas Artesanais, Risotos, Sobremesas);
   - abas Início, Receitas, Lista de Compras, Perfil;
   - timer com vibração, porções 1x/2x/4x, passo a passo e lista de compras.
3. Abrir o app criado no navegador de teste e conferir: fotos carregadas, abas certas, modo cozinha, lista de compras, zero erros na tela.
4. Publicar o app criado e mandar os dois links: preview e público.

## O que pode dar errado
- A IA de fotos pode passar do tempo limite. Se isso acontecer, o app nasce com capa em cor sólida. Eu aviso e tento gerar mais uma vez.
- Se o Criador pedir confirmação na sua conta, eu peço sua aprovação na hora.

## Detalhes técnicos
- Entrar como o seu usuário no preview (sessão de teste) e chamar o fluxo de criação de `ai-builder.functions.ts` com o prompt, para que as fotos venham do gerador real (o teste local não tem a chave da IA).
- Conferir no log o tempo do Arquiteto e das fotos (`imgBudget` 18s) e o estágio `app:chameleon-tabs`.
- Confirmar no banco que o projeto e a versão publicada foram salvos.
- Verificação final com Playwright em 390x844 e capturas em Files.
