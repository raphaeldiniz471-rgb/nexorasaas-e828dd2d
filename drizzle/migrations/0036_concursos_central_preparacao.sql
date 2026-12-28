CREATE TABLE public.edu_catalog_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL, name text NOT NULL, position int NOT NULL DEFAULT 0
);
CREATE TABLE public.edu_catalog_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL, name text NOT NULL,
  modules jsonb NOT NULL DEFAULT '[]'::jsonb,
  legal boolean NOT NULL DEFAULT false
);
CREATE TABLE public.edu_catalog_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.edu_catalog_categories(id) ON DELETE CASCADE,
  slug text UNIQUE NOT NULL, title text NOT NULL, description text NOT NULL DEFAULT '',
  cargo text NOT NULL DEFAULT '', subjects text[] NOT NULL DEFAULT '{}',
  position int NOT NULL DEFAULT 0, active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.edu_legal_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL, title text NOT NULL, reference text NOT NULL,
  url text NOT NULL, version text NOT NULL, checked_at date NOT NULL,
  status text NOT NULL DEFAULT 'vigente' CHECK (status IN ('vigente','verificar','alterada'))
);
CREATE TABLE public.edu_bank_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_slug text NOT NULL, topic text NOT NULL,
  difficulty smallint NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 3),
  stem text NOT NULL, options jsonb NOT NULL,
  origin text NOT NULL DEFAULT 'nexora' CHECK (origin IN ('real','adaptada','nexora')),
  banca text, concurso text, ano int, cargo text, source_url text, source_note text,
  legal_source_id uuid REFERENCES public.edu_legal_sources(id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','flagged','retired')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX edu_bank_questions_subject_idx ON public.edu_bank_questions(subject_slug, topic);
CREATE TABLE public.edu_bank_keys (
  question_id uuid PRIMARY KEY REFERENCES public.edu_bank_questions(id) ON DELETE CASCADE,
  correct text NOT NULL, explanation text NOT NULL, concept text NOT NULL DEFAULT ''
);
CREATE TABLE public.edu_bank_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, question_id uuid NOT NULL REFERENCES public.edu_bank_questions(id) ON DELETE CASCADE,
  chosen text NOT NULL, is_correct boolean NOT NULL, time_ms int NOT NULL DEFAULT 0,
  mode text NOT NULL DEFAULT 'practice', simulation_id uuid, course_slug text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX edu_bank_answers_user_idx ON public.edu_bank_answers(user_id, created_at DESC);
CREATE TABLE public.edu_simulations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, course_slug text, mode text NOT NULL DEFAULT 'personalizado',
  config jsonb NOT NULL DEFAULT '{}'::jsonb, question_ids uuid[] NOT NULL DEFAULT '{}',
  paper_id uuid, started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz,
  correct int, total int, duration_s int, result jsonb
);
CREATE TABLE public.edu_exam_papers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL, banca text NOT NULL, concurso text NOT NULL, ano int NOT NULL, cargo text NOT NULL,
  source_url text NOT NULL, duration_min int, rules text, validated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.edu_exam_paper_questions (
  paper_id uuid NOT NULL REFERENCES public.edu_exam_papers(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.edu_bank_questions(id) ON DELETE CASCADE,
  position int NOT NULL, PRIMARY KEY (paper_id, question_id)
);
CREATE TABLE public.edu_content_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type text NOT NULL, content_id uuid NOT NULL,
  legal_source_id uuid REFERENCES public.edu_legal_sources(id),
  reason text NOT NULL, status text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','revisado','descartado')),
  created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz, resolved_by uuid
);
CREATE TABLE public.edu_gamification (
  user_id uuid PRIMARY KEY, xp int NOT NULL DEFAULT 0, streak int NOT NULL DEFAULT 0,
  best_streak int NOT NULL DEFAULT 0, last_day date, selected_course text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.edu_journeys ADD COLUMN IF NOT EXISTS catalog_course_slug text;

GRANT SELECT ON public.edu_catalog_categories, public.edu_catalog_subjects, public.edu_catalog_courses, public.edu_legal_sources, public.edu_bank_questions, public.edu_exam_papers, public.edu_exam_paper_questions TO authenticated;
GRANT SELECT ON public.edu_bank_answers, public.edu_simulations, public.edu_gamification TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.edu_content_flags TO authenticated;
GRANT ALL ON public.edu_catalog_categories, public.edu_catalog_subjects, public.edu_catalog_courses, public.edu_legal_sources, public.edu_bank_questions, public.edu_bank_keys, public.edu_bank_answers, public.edu_simulations, public.edu_exam_papers, public.edu_exam_paper_questions, public.edu_content_flags, public.edu_gamification TO service_role;

ALTER TABLE public.edu_catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_catalog_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_catalog_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_legal_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_bank_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_bank_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_bank_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_simulations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_exam_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_exam_paper_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_content_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edu_gamification ENABLE ROW LEVEL SECURITY;

CREATE POLICY "catalog read" ON public.edu_catalog_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "subjects read" ON public.edu_catalog_subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "courses read" ON public.edu_catalog_courses FOR SELECT TO authenticated USING (active);
CREATE POLICY "legal read" ON public.edu_legal_sources FOR SELECT TO authenticated USING (true);
CREATE POLICY "bank read" ON public.edu_bank_questions FOR SELECT TO authenticated USING (status <> 'retired');
CREATE POLICY "papers read" ON public.edu_exam_papers FOR SELECT TO authenticated USING (validated);
CREATE POLICY "paper q read" ON public.edu_exam_paper_questions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.edu_exam_papers p WHERE p.id = paper_id AND p.validated));
CREATE POLICY "own answers" ON public.edu_bank_answers FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own simulations" ON public.edu_simulations FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own gamification" ON public.edu_gamification FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "admin flags" ON public.edu_content_flags FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE OR REPLACE FUNCTION public.edu_bank_guard_origin() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.origin = 'real' AND (NEW.banca IS NULL OR NEW.concurso IS NULL OR NEW.ano IS NULL OR NEW.cargo IS NULL OR NEW.source_url IS NULL) THEN
    RAISE EXCEPTION 'Questão real exige banca, concurso, ano, cargo e fonte verificável';
  END IF;
  IF NEW.origin = 'adaptada' AND NEW.source_url IS NULL AND NEW.source_note IS NULL THEN
    RAISE EXCEPTION 'Questão adaptada exige indicação da origem';
  END IF;
  IF NEW.origin = 'nexora' THEN NEW.banca := NULL; NEW.concurso := NULL; NEW.ano := NULL; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER edu_bank_guard_origin BEFORE INSERT OR UPDATE ON public.edu_bank_questions FOR EACH ROW EXECUTE FUNCTION public.edu_bank_guard_origin();

CREATE OR REPLACE FUNCTION public.edu_flag_on_legal_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'alterada' AND OLD.status IS DISTINCT FROM 'alterada' THEN
    INSERT INTO public.edu_content_flags(content_type, content_id, legal_source_id, reason)
    SELECT 'question', q.id, NEW.id, 'Conteúdo potencialmente afetado por atualização legislativa: ' || NEW.title
    FROM public.edu_bank_questions q WHERE q.legal_source_id = NEW.id;
    UPDATE public.edu_bank_questions SET status = 'flagged' WHERE legal_source_id = NEW.id AND status = 'active';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER edu_flag_on_legal_change AFTER UPDATE ON public.edu_legal_sources FOR EACH ROW EXECUTE FUNCTION public.edu_flag_on_legal_change();

INSERT INTO public.edu_catalog_categories(slug,name,position) VALUES ('seguranca-publica','Segurança Pública',1),('administrativo','Administrativo',2);

INSERT INTO public.edu_catalog_subjects(slug,name,legal,modules) VALUES
('portugues','Português',false,'[{"title":"Interpretação de Texto","lessons":["Compreensão textual","Inferência","Informações explícitas e implícitas","Ideia principal"]},{"title":"Gramática","lessons":["Concordância verbal e nominal","Regência","Crase","Pontuação"]}]'),
('direito-constitucional','Direito Constitucional',true,'[{"title":"Princípios Fundamentais","lessons":["Fundamentos da República","Objetivos fundamentais"]},{"title":"Direitos e Garantias","lessons":["Direitos individuais (art. 5º)","Remédios constitucionais"]},{"title":"Segurança Pública","lessons":["Art. 144 e órgãos de segurança"]}]'),
('direito-administrativo','Direito Administrativo',true,'[{"title":"Princípios","lessons":["Princípios expressos (art. 37)"]},{"title":"Atos e Poderes","lessons":["Atributos do ato administrativo","Poder de polícia"]}]'),
('legislacao','Legislação Específica',true,'[{"title":"Legislação do cargo","lessons":["Estatuto Geral das Guardas Municipais","Código de Trânsito Brasileiro"]}]'),
('direitos-humanos','Direitos Humanos',true,'[{"title":"Fundamentos","lessons":["Declaração Universal dos Direitos Humanos"]}]'),
('informatica','Informática',false,'[{"title":"Fundamentos","lessons":["Atalhos e sistema operacional","Segurança da informação","Internet e navegação"]}]'),
('raciocinio-logico','Raciocínio Lógico',false,'[{"title":"Lógica proposicional","lessons":["Negação","Equivalências"]},{"title":"Matemática básica","lessons":["Porcentagem","Sequências"]}]'),
('conhecimentos-gerais','Conhecimentos Gerais',false,'[{"title":"Atualidades e cidadania","lessons":["Organização do Estado","Atualidades"]}]');

INSERT INTO public.edu_catalog_courses(category_id,slug,title,cargo,description,subjects,position)
SELECT c.id, v.slug, v.title, v.cargo, v.descr, v.subj, v.pos FROM (VALUES
('seguranca-publica','guarda-municipal','Guarda Municipal','Guarda Civil Municipal','Preparação para guardas municipais com foco em legislação, direitos e rotina de prova.',ARRAY['portugues','direito-constitucional','direito-administrativo','legislacao','direitos-humanos','informatica','raciocinio-logico','conhecimentos-gerais'],1),
('seguranca-publica','policia-militar','Polícia Militar','Soldado PM','Base para soldado das polícias militares estaduais.',ARRAY['portugues','direito-constitucional','direito-administrativo','direitos-humanos','informatica','raciocinio-logico','conhecimentos-gerais'],2),
('seguranca-publica','policia-civil','Polícia Civil','Agente / Escrivão / Investigador','Preparação para carreiras da polícia judiciária estadual.',ARRAY['portugues','direito-constitucional','direito-administrativo','direitos-humanos','informatica','raciocinio-logico'],3),
('seguranca-publica','policia-penal','Polícia Penal','Policial Penal','Preparação para policial penal estadual e federal.',ARRAY['portugues','direito-constitucional','direito-administrativo','direitos-humanos','informatica','raciocinio-logico'],4),
('seguranca-publica','bombeiro-militar','Bombeiro Militar','Soldado BM','Base para soldado dos corpos de bombeiros militares.',ARRAY['portugues','direito-constitucional','informatica','raciocinio-logico','conhecimentos-gerais'],5),
('seguranca-publica','agente-de-transito','Agente de Trânsito','Agente de Trânsito','Foco em Código de Trânsito e conhecimentos básicos.',ARRAY['portugues','legislacao','direito-administrativo','informatica','raciocinio-logico'],6),
('seguranca-publica','policia-federal','Polícia Federal','Agente / Escrivão','Base de disciplinas comuns às carreiras da Polícia Federal.',ARRAY['portugues','direito-constitucional','direito-administrativo','informatica','raciocinio-logico'],7),
('seguranca-publica','policia-rodoviaria-federal','Polícia Rodoviária Federal','Policial Rodoviário Federal','Base comum com ênfase em legislação de trânsito.',ARRAY['portugues','direito-constitucional','direito-administrativo','legislacao','direitos-humanos','informatica','raciocinio-logico'],8),
('administrativo','assistente-administrativo','Assistente Administrativo','Assistente Administrativo','Conteúdo comum de concursos administrativos de nível médio.',ARRAY['portugues','direito-administrativo','informatica','raciocinio-logico'],1),
('administrativo','tecnico-administrativo','Técnico Administrativo','Técnico Administrativo','Base para técnicos administrativos federais, estaduais e municipais.',ARRAY['portugues','direito-constitucional','direito-administrativo','informatica','raciocinio-logico'],2),
('administrativo','inss','INSS','Técnico do Seguro Social','Base de disciplinas comuns ao Técnico do Seguro Social.',ARRAY['portugues','direito-constitucional','direito-administrativo','informatica','raciocinio-logico'],3),
('administrativo','tribunais','Tribunais','Técnico Judiciário','Base para técnicos de tribunais.',ARRAY['portugues','direito-constitucional','direito-administrativo','informatica','raciocinio-logico'],4),
('administrativo','prefeituras','Prefeituras','Cargos municipais','Base para concursos municipais.',ARRAY['portugues','direito-administrativo','informatica','raciocinio-logico','conhecimentos-gerais'],5),
('administrativo','camaras-municipais','Câmaras Municipais','Cargos legislativos municipais','Base para câmaras municipais.',ARRAY['portugues','direito-constitucional','direito-administrativo','informatica','raciocinio-logico'],6)
) AS v(cat,slug,title,cargo,descr,subj,pos) JOIN public.edu_catalog_categories c ON c.slug = v.cat;

INSERT INTO public.edu_legal_sources(slug,title,reference,url,version,checked_at,status) VALUES
('cf88','Constituição Federal de 1988','CF/88','https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm','Texto compilado (Planalto)','2026-09-29','verificar'),
('lei-13022','Estatuto Geral das Guardas Municipais','Lei nº 13.022/2014','https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l13022.htm','Texto compilado (Planalto)','2026-09-29','verificar'),
('ctb','Código de Trânsito Brasileiro','Lei nº 9.503/1997','https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm','Texto compilado (Planalto)','2026-09-29','verificar'),
('dudh','Declaração Universal dos Direitos Humanos','Resolução 217 A (III) da ONU, 1948','https://www.un.org/en/about-us/universal-declaration-of-human-rights','Texto de 1948','2026-09-29','vigente');

WITH q(subject_slug,topic,difficulty,stem,opts,correct,expl,concept,legal) AS (VALUES
('portugues','Concordância verbal',2,'Assinale a alternativa em que a concordância verbal está de acordo com a norma-padrão.','["Fazem dois anos que me mudei.","Houveram muitos problemas na reunião.","Faz dois anos que me mudei.","Existe muitas dúvidas sobre o edital.","Devem haver vagas remanescentes."]','C','"Fazer" indicando tempo decorrido é impessoal e fica no singular: "Faz dois anos". "Haver" no sentido de existir também é impessoal (A, B, E erradas) e "existir" concorda com o sujeito "muitas dúvidas" (D errada).','Verbos impessoais (haver = existir, fazer = tempo) ficam na 3ª pessoa do singular, inclusive quando acompanhados de auxiliar.',NULL),
('portugues','Crase',2,'Assinale a alternativa em que o acento indicativo de crase está empregado corretamente.','["Fui à Brasília no feriado.","Entreguei o documento à ela.","Refiro-me à professora do curso.","Começou à chover forte.","Ficaram frente à frente."]','C','"Referir-se a" exige preposição e "professora" admite artigo "a": a + a = à. Não há crase antes de pronome pessoal (B), verbo (D), em expressões com palavras repetidas (E) nem antes de "Brasília" sem determinante (A).','Crase = preposição "a" + artigo "a". Teste: troque por palavra masculina; se virar "ao", há crase.',NULL),
('portugues','Regência',2,'Assinale a alternativa correta quanto à regência verbal.','["Assisti o filme ontem.","Prefiro estudar do que trabalhar.","Obedeça o regulamento.","Aspiro ao cargo de guarda municipal.","Esqueci do compromisso."]','D','"Aspirar" no sentido de desejar exige a preposição "a": aspirar ao cargo. "Assistir" (ver) pede "a" (A), "preferir" pede "a", sem "do que" (B), "obedecer" pede "a" (C) e "esquecer" sem pronome não leva "de" (E).','A regência muda conforme o sentido do verbo: aspirar (desejar) = VTI com "a"; aspirar (inalar) = VTD.',NULL),
('portugues','Pontuação',1,'Assinale a alternativa em que a vírgula foi empregada corretamente.','["O guarda, fez a ronda noturna.","Maria, traga o relatório da ocorrência.","Ontem à noite os alunos, chegaram cedo.","O edital que foi publicado ontem, prevê 50 vagas.","Os servidores, e os estagiários participaram."]','B','A vírgula isola o vocativo "Maria". Nas demais há vírgula separando sujeito do verbo (A, C, D) ou antes de "e" que liga termos do mesmo sujeito (E).','Não se separa sujeito de verbo com vírgula; vocativo sempre é isolado por vírgula.',NULL),
('portugues','Ideia principal',1,'Leia: "A presença da guarda nas praças reduziu os furtos, mas a iluminação precária ainda afasta moradores à noite." A ideia principal do trecho é:','["A guarda não atua nas praças.","A iluminação é o único problema da cidade.","Houve melhora na segurança, embora ainda existam obstáculos ao uso noturno das praças.","Os moradores não confiam na guarda.","Os furtos aumentaram por causa da iluminação."]','C','O trecho apresenta um avanço (redução dos furtos) e, pelo conectivo adversativo "mas", uma limitação (iluminação precária). A alternativa C reúne as duas partes sem extrapolar.','Ideia principal considera o texto inteiro; o conectivo "mas" introduz a informação de maior peso argumentativo, sem anular a anterior.',NULL),
('direito-constitucional','Fundamentos da República',1,'São fundamentos da República Federativa do Brasil previstos no art. 1º da Constituição Federal, EXCETO:','["a soberania.","a cidadania.","a dignidade da pessoa humana.","o pluralismo político.","garantir o desenvolvimento nacional."]','E','"Garantir o desenvolvimento nacional" é objetivo fundamental (art. 3º, II). Os fundamentos do art. 1º são soberania, cidadania, dignidade da pessoa humana, valores sociais do trabalho e da livre iniciativa e pluralismo político.','Mnemônico SO-CI-DI-VA-PLU para fundamentos; objetivos começam por verbos (construir, garantir, erradicar, promover).','cf88'),
('direito-constitucional','Direitos individuais (art. 5º)',2,'Segundo o art. 5º, XI, da Constituição Federal, a casa é asilo inviolável do indivíduo, podendo-se nela penetrar sem consentimento do morador, por determinação judicial:','["a qualquer hora.","somente durante o dia.","somente durante a noite.","apenas com autorização do delegado.","nunca, em nenhuma hipótese."]','B','Por determinação judicial, apenas durante o dia. A qualquer hora, somente em caso de flagrante delito, desastre ou para prestar socorro.','Flagrante, desastre e socorro: qualquer hora. Ordem judicial: só de dia.','cf88'),
('direito-constitucional','Remédios constitucionais',1,'O remédio constitucional cabível para proteger a liberdade de locomoção ameaçada por ilegalidade ou abuso de poder é:','["mandado de segurança.","habeas data.","habeas corpus.","mandado de injunção.","ação popular."]','C','O habeas corpus (art. 5º, LXVIII) protege o direito de ir, vir e permanecer. Habeas data trata de informações pessoais; mandado de segurança protege direito líquido e certo não amparado por HC ou HD.','Cada remédio tem um bem jurídico: locomoção → HC; informação pessoal → HD; direito líquido e certo residual → MS.','cf88'),
('direito-constitucional','Art. 144 e órgãos de segurança',2,'De acordo com o art. 144, § 8º, da Constituição Federal, os Municípios poderão constituir guardas municipais destinadas:','["ao policiamento ostensivo estadual.","à proteção de seus bens, serviços e instalações, conforme dispuser a lei.","à apuração de infrações penais.","ao patrulhamento das rodovias federais.","à execução de atividades de defesa civil exclusivamente."]','B','O § 8º do art. 144 prevê guardas municipais para proteção de bens, serviços e instalações do Município, conforme a lei. Apuração de infrações cabe às polícias civis e federal; rodovias federais à PRF.','Distinga a finalidade constitucional de cada órgão do art. 144.','cf88'),
('direito-administrativo','Princípios expressos (art. 37)',1,'São princípios expressos no caput do art. 37 da Constituição Federal, EXCETO:','["legalidade.","impessoalidade.","moralidade.","razoabilidade.","eficiência."]','D','O caput do art. 37 traz legalidade, impessoalidade, moralidade, publicidade e eficiência (LIMPE). Razoabilidade é princípio implícito/reconhecido pela doutrina e jurisprudência, não expresso no caput.','LIMPE = Legalidade, Impessoalidade, Moralidade, Publicidade, Eficiência.','cf88'),
('direito-administrativo','Atributos do ato administrativo',2,'O atributo do ato administrativo que permite à Administração executar suas decisões diretamente, sem necessidade de prévia ordem judicial, nas hipóteses admitidas, é a:','["presunção de legitimidade.","imperatividade.","autoexecutoriedade.","tipicidade.","motivação."]','C','Autoexecutoriedade é a possibilidade de a Administração executar o ato por seus próprios meios. Imperatividade é impor obrigações independentemente de concordância; presunção de legitimidade é a presunção de conformidade com a lei.','Atributos: presunção de legitimidade, imperatividade, autoexecutoriedade e tipicidade (PATI). Motivação é elemento/requisito, não atributo.',NULL),
('direito-administrativo','Poder de polícia',2,'A atividade da Administração que limita ou condiciona o uso de bens, o exercício de direitos e atividades individuais em benefício do interesse público denomina-se:','["poder hierárquico.","poder disciplinar.","poder regulamentar.","poder de polícia.","poder vinculado."]','D','É o conceito de poder de polícia (art. 78 do Código Tributário Nacional). Hierárquico organiza a estrutura interna; disciplinar pune servidores e vinculados; regulamentar edita normas para fiel execução das leis.','Poder de polícia atua sobre particulares em geral; disciplinar, sobre quem tem vínculo especial com a Administração.',NULL),
('legislacao','Estatuto Geral das Guardas Municipais',1,'A Lei nº 13.022/2014 dispõe sobre:','["o Código de Trânsito Brasileiro.","o Estatuto Geral das Guardas Municipais.","o Estatuto dos Servidores Públicos Federais.","a Lei de Abuso de Autoridade.","o Estatuto da Criança e do Adolescente."]','B','A Lei nº 13.022/2014 institui normas gerais para as guardas municipais, o Estatuto Geral das Guardas Municipais, regulamentando o § 8º do art. 144 da CF.','Associe cada lei ao seu número: 13.022/2014 (guardas), 9.503/1997 (CTB), 8.112/1990 (servidores federais).','lei-13022'),
('legislacao','Código de Trânsito Brasileiro',1,'O Código de Trânsito Brasileiro foi instituído pela:','["Lei nº 8.112/1990.","Lei nº 9.503/1997.","Lei nº 13.022/2014.","Lei nº 8.069/1990.","Lei nº 11.343/2006."]','B','O CTB é a Lei nº 9.503/1997. As demais tratam de servidores federais, guardas municipais, ECA e drogas, respectivamente.','Memorize os números das principais leis do edital.','ctb'),
('direitos-humanos','Declaração Universal dos Direitos Humanos',1,'A Declaração Universal dos Direitos Humanos foi adotada e proclamada pela Assembleia Geral da ONU em:','["1945.","1948.","1966.","1969.","1988."]','B','A DUDH foi proclamada em 10 de dezembro de 1948 (Resolução 217 A III). 1945 é a Carta da ONU; 1966 os Pactos Internacionais; 1969 a Convenção Americana; 1988 a Constituição brasileira.','Linha do tempo: Carta da ONU (1945) → DUDH (1948) → Pactos (1966) → Pacto de San José (1969).','dudh'),
('informatica','Atalhos e sistema operacional',1,'No Windows, o atalho de teclado padrão para copiar um item selecionado é:','["Ctrl + V","Ctrl + X","Ctrl + C","Ctrl + Z","Ctrl + A"]','C','Ctrl + C copia. Ctrl + V cola, Ctrl + X recorta, Ctrl + Z desfaz e Ctrl + A seleciona tudo.','Atalhos básicos de edição costumam ser cobrados em conjunto; memorize as diferenças.',NULL),
('informatica','Segurança da informação',1,'A técnica em que um criminoso envia mensagem falsa, fingindo ser uma instituição confiável, para obter dados pessoais da vítima é chamada de:','["phishing.","backup.","firewall.","criptografia.","spooling."]','A','Phishing é a fraude por engenharia social com mensagens ou páginas falsas. Firewall filtra tráfego de rede; criptografia protege dados; backup é cópia de segurança.','Phishing explora a confiança do usuário, não uma falha técnica do sistema.',NULL),
('informatica','Internet e navegação',1,'Ao acessar um site cujo endereço começa com "https://", o usuário tem indicação de que:','["o site é oficial do governo.","a comunicação entre navegador e servidor é criptografada.","o site não possui vírus.","o acesso não exige internet.","o site é gratuito."]','B','O "s" de HTTPS indica uso de protocolo seguro (TLS), que criptografa a comunicação. Isso não garante que o site seja confiável ou livre de golpes.','HTTPS protege o canal, não atesta a honestidade do site.',NULL),
('raciocinio-logico','Negação',2,'A negação lógica da proposição "Todo guarda é atento" é:','["Nenhum guarda é atento.","Todo guarda é desatento.","Algum guarda não é atento.","Algum guarda é atento.","Nenhum atento é guarda."]','C','Para negar "todo A é B", basta existir pelo menos um A que não seja B: "Algum guarda não é atento". "Nenhum" seria a contrária, não a negação.','Negação de "todo" = "algum... não"; negação de "algum" = "nenhum".',NULL),
('raciocinio-logico','Equivalências',2,'Uma proposição logicamente equivalente a "Se chove, então fico em casa" é:','["Se fico em casa, então chove.","Se não chove, então não fico em casa.","Se não fico em casa, então não chove.","Chove e não fico em casa.","Não chove e fico em casa."]','C','A contrapositiva (se não q, então não p) é equivalente à condicional. A e B são a recíproca e a inversa, que não são equivalentes; D é a negação.','p → q ≡ ~q → ~p ≡ ~p ∨ q.',NULL),
('raciocinio-logico','Porcentagem',1,'Uma guarda municipal tem 150 agentes, dos quais 20% atuam no turno da noite. Quantos agentes atuam à noite?','["20","25","30","35","40"]','C','20% de 150 = 0,20 × 150 = 30.','Porcentagem é fração de 100: x% de N = x/100 × N.',NULL),
('raciocinio-logico','Sequências',1,'Na sequência 2, 6, 18, 54, ..., o próximo termo é:','["108","148","162","216","72"]','C','Cada termo é o anterior multiplicado por 3 (progressão geométrica de razão 3): 54 × 3 = 162.','Verifique primeiro diferenças (PA) e depois razões (PG).',NULL),
('conhecimentos-gerais','Organização do Estado',1,'Segundo a Constituição Federal, a organização político-administrativa da República Federativa do Brasil compreende:','["apenas a União e os Estados.","a União, os Estados, o Distrito Federal e os Municípios.","a União, os Territórios e os Municípios.","somente os Municípios e o Distrito Federal.","os Poderes Executivo, Legislativo e Judiciário."]','B','Art. 18 da CF: União, Estados, Distrito Federal e Municípios, todos autônomos. Territórios integram a União; os Poderes são outra classificação.','Entes federativos ≠ Poderes da União.','cf88')
), ins AS (
  INSERT INTO public.edu_bank_questions(subject_slug,topic,difficulty,stem,options,origin,source_note,legal_source_id)
  SELECT q.subject_slug,q.topic,q.difficulty,q.stem,
    (SELECT jsonb_agg(jsonb_build_object('key', chr(64+ord::int),'text',val) ORDER BY ord) FROM jsonb_array_elements_text(q.opts::jsonb) WITH ORDINALITY AS t(val,ord)),
    'nexora','Questão gerada pela Nexora para treinamento',(SELECT id FROM public.edu_legal_sources l WHERE l.slug = q.legal)
  FROM q RETURNING id, stem
)
INSERT INTO public.edu_bank_keys(question_id,correct,explanation,concept)
SELECT ins.id, q.correct, q.expl, q.concept FROM ins JOIN q ON q.stem = ins.stem;