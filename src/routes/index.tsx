<div className="hidden">Execute esta instrucao no projeto: NEXORA — FINAL NEW-PROJECT ROUTE MATERIALIZATION VALIDATION

As seis rotas anteriormente ausentes foram materializadas fisicamente:

dashboard/$id
dashboard/auditoria
crm/$id
crm/novo
crm/$id/editar
crm/auditoria

Elas também foram integradas ao "FrontendEngine" e ao banco de dados.

Agora execute uma validação real em um projeto NOVO, criado do zero.

NÃO fazer

Não:

- adicionar as rotas novamente;
- alterar o Delivery Gate para ignorá-las;
- criar bypass;
- mascarar erros;
- declarar sucesso apenas porque os arquivos existem.

TESTE

Criar um novo projeto usando o fluxo normal da Nexora:

ENTREVISTA
↓
PROJECT SPECIFICATION
↓
PROJECT GENERATION
↓
DATABASE
↓
BACKEND
↓
FRONTEND
↓
ROUTE DISCOVERY
↓
FRONTEND MANIFEST
↓
QUALITY GATE
↓
OFFICIAL COMPOSITION
↓
DELIVERY GATE

VALIDAR AS SEIS ROTAS

Confirmar individualmente:

dashboard/$id
dashboard/auditoria
crm/$id
crm/novo
crm/$id/editar
crm/auditoria

Cada uma deve:

[✓] existir fisicamente
[✓] ser descoberta pelo FrontendEngine
[✓] ser normalizada corretamente
[✓] aparecer no Frontend Manifest
[✓] ser reconhecida pelo Quality Gate
[✓] ser aceita pela Official Composition
[✓] funcionar no projeto novo

RESULTADO OBRIGATÓRIO

Executar o Delivery Gate e verificar exatamente:

frontend_manifest_pages_missing = []

Depois executar uma segunda geração independente do mesmo tipo de projeto.

Resultado esperado:

PROJECT A
→ PASS

PROJECT B
→ PASS

Também executar:

BUILD
↓
RELOAD
↓
RESTART
↓
ROUTE DISCOVERY
↓
MANIFEST VALIDATION
↓
DELIVERY

SE FALHAR

Se qualquer rota voltar a aparecer como ausente:

1. Não faça outro patch superficial.
2. Identifique exatamente em qual etapa ela desapareceu:

SPEC
→ MATERIALIZATION
→ DISCOVERY
→ NORMALIZATION
→ MANIFEST
→ QUALITY GATE
→ COMPOSITION

3. Corrija a causa raiz.
4. Gere um projeto novo novamente.
5. Execute toda a validação novamente.

CRITÉRIO DEFINITIVO

Só declarar o problema resolvido quando:

[✓] Projeto novo criado
[✓] Seis rotas materializadas
[✓] Seis rotas descobertas
[✓] Manifesto sincronizado
[✓] frontend_manifest_pages_missing = []
[✓] Quality Gate PASS
[✓] Official Composition PASS
[✓] Delivery Gate PASS
[✓] Segundo projeto novo PASS
[✓] Restart validation PASS

Não declarar "STABLE" antes de todas essas verificações.</div>