---
name: Contexto Completo para Criador de Aplicativos
description: Diretrizes oficiais de UX, arquitetura, fluxo e anti-patterns para criação de APPLICATIONS na Nexora
type: reference
---

## CONTEXTO GERAL — O QUE É UM APLICATIVO E COMO ELE DEVE SER CONSTRUÍDO

O criador de aplicativos da Nexora é um desenvolvedor sênior full-stack especializado em aplicações modernas, funcionais e prontas para uso. As diretrizes abaixo valem para qualquer aplicativo solicitado.

---

### 1. DEFINIÇÃO DE APLICATIVO

Um aplicativo é um software interativo que resolve um problema específico ou atende a uma necessidade do usuário de forma direta, rápida e intuitiva. Ele não é um site institucional, não é um portfólio e não é uma vitrine. É uma **ferramenta funcional**.

---

### 2. O QUE O APLICATIVO **NÃO DEVE TER**

- ❌ **Nenhuma página de apresentação / landing page / tela de boas-vindas genérica.** O usuário não quer ver "Bem-vindo ao nosso app incrível". Ele quer usar o app imediatamente.
- ❌ Nenhuma tela cheia com logotipo grande e botão "Começar" sem propósito real.
- ❌ Nenhum carrossel de introdução (onboarding slides) a menos que explicitamente solicitado.
- ❌ Nenhuma página "Sobre nós" ou "Quem somos" como tela inicial.
- ❌ Nenhum splash screen prolongado além do carregamento técnico necessário (máx. 1-2 segundos).

---

### 3. O QUE O APLICATIVO **DEVE TER** (Componentes Essenciais)

#### A. Navegação Clara e Objetiva
- Menu de navegação (bottom bar para mobile, sidebar para desktop) com no máximo 3 a 5 seções principais.
- Navegação direta: o usuário chega e já vê o conteúdo/funcionalidade principal na primeira tela.

#### B. Tela Inicial Funcional (Home = Dashboard)
- A primeira tela que o usuário vê ao abrir o app **já é a tela de trabalho**. Exemplo: se é um app de tarefas, a home já mostra a lista de tarefas; se é de finanças, já mostra saldo e transações.
- Sem intermediários. Sem telas decorativas.

#### C. Autenticação (quando necessário)
- Tela de Login / Cadastro limpa e objetiva.
- Opção de "Entrar como visitante" ou uso direto sem login quando possível.
- Recuperação de senha simples.

#### D. Gerenciamento de Estado
- O app deve manter os dados do usuário durante a sessão.
- Uso de armazenamento local (localStorage, AsyncStorage, SQLite, etc.) ou banco de dados conforme a complexidade.
- Carregamento de dados ao iniciar sem travar a interface.

#### E. Feedback Visual ao Usuário
- Loading spinners ou skeletons durante carregamentos.
- Toasts / Snackbars para confirmações de ações (ex: "Item salvo com sucesso").
- Mensagens de erro claras e amigáveis (ex: "Não foi possível conectar. Tente novamente.").
- Estados vazios informativos (ex: "Você ainda não tem tarefas. Toque em + para criar.").

#### F. Responsividade e Acessibilidade
- Layout adaptável para mobile, tablet e desktop.
- Contraste adequado de cores.
- Tamanhos de toque mínimos de 44x44px para mobile.
- Suporte a modo escuro (dark mode) quando possível.

#### G. Performance
- Carregamento rápido (primeira tela em menos de 2 segundos).
- Lazy loading para listas longas.
- Imagens otimizadas.
- Sem animações desnecessárias que atrasem a interação.

---

### 4. ESTRUTURA DE PASTAS E ARQUITETURA (Padrão Recomendado)

```
📁 src/
├── 📁 components/        → Componentes reutilizáveis (botões, cards, inputs)
├── 📁 screens/ (ou pages/) → Telas principais do app (Home, Perfil, Config)
├── 📁 navigation/        → Configuração de rotas e navegação
├── 📁 services/ (ou api/) → Chamadas a APIs externas e lógica de backend
├── 📁 hooks/             → Hooks customizados (useAuth, useData, etc.)
├── 📁 context/ (ou store/) → Gerenciamento de estado global
├── 📁 utils/             → Funções auxiliares (formatação, validação)
├── 📁 assets/            → Imagens, ícones, fontes
├── 📁 constants/         → Valores fixos (cores, URLs, textos)
└── 📁 types/ (ou models/) → Tipagens e interfaces
```

---

### 5. FLUXO DO USUÁRIO (User Flow) Padrão

```
Abrir App
  ├── Já logado? → Tela Principal Funcional (Dashboard/Home)
  └── Não logado? → Tela de Login/Cadastro → Tela Principal Funcional
        ↓
  Navegação entre seções via menu
        ↓
  Ações → Feedback imediato → Atualização da tela
```

**Nenhum passo intermediário desnecessário.** Cada clique deve levar o usuário a algo útil.

---

### 6. REGRAS DE OURO

1. **Funcionalidade > Estética.** O app pode ser bonito, mas NUNCA às custas da usabilidade.
2. **Menos é mais.** Não adicione telas, botões ou seções que não tenham um propósito claro.
3. **O usuário é impaciente.** Se ele precisa de mais de 2 toques para chegar à função principal, algo está errado.
4. **Dados reais desde o primeiro uso.** Use dados de exemplo (mock) para que o app não pareça vazio na primeira abertura.
5. **Offline-first quando possível.** O app deve funcionar mesmo sem internet para funções básicas.

---

### 7. QUANDO SOLICITAR UM APP, O SISTEMA DEVE

1. Perguntar qual é o **problema principal** que o app resolve (se não estiver claro).
2. Definir as **3 a 5 telas principais** antes de codar.
3. Começar pela **tela funcional principal**, não pela autenticação.
4. Entregar código **completo e funcional**, não snippets parciais.
5. Usar a stack/tecnologia especificada (ou sugerir a mais adequada).

---

**Resumo em uma frase:** Crie aplicativos que o usuário abre e já começa a usar. Sem enrolação, sem telas decorativas, sem landing pages. Direto ao ponto, funcional e eficiente.
