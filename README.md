# Hypertro

Aplicativo web mobile-first para treinos, exercícios, metas, estatísticas e evolução corporal. O visual segue as referências enviadas: fundo dark/chumbo, cards premium, verde neon, navegação inferior fixa e experiência próxima de app nativo.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Supabase Auth
- Supabase PostgreSQL
- Row Level Security
- React Hook Form
- Zod
- Recharts
- Lucide React
- PWA básico
- Deploy na Vercel

## Arquitetura

O app usa Server Components para rotas autenticadas e dados iniciais, Client Components para formulários, charts, sessão de treino e navegação interativa. O Supabase é acessado por clientes separados:

- `src/lib/supabase/server.ts`: uso em Server Components e Server Actions.
- `src/lib/supabase/browser.ts`: uso em login, logout e interações client-side.
- `src/proxy.ts`: renova sessão Supabase via cookies.
- `src/app/actions.ts`: mutations validadas com Zod e protegidas pelo usuário autenticado.
- `supabase/schema.sql`: schema, triggers, índices e policies RLS.

## Árvore Principal

```text
src/
  app/
    (auth)/
      login/
      signup/
      reset-password/
    (app)/
      home/
      workouts/
      exercises/
      statistics/
      profile/
      goals/
    actions.ts
    globals.css
    layout.tsx
  components/
    auth/
    dashboard/
    exercises/
    layout/
    profile/
    stats/
    workouts/
    ui.tsx
  lib/
    supabase/
    data.ts
    demo-data.ts
    env.ts
    schemas.ts
    types.ts
    utils.ts
public/
  icon.svg
  manifest.webmanifest
  sw.js
supabase/
  schema.sql
```

## Instalação Local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Configure `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Opcional: conexão Strava em Perfil > Conexões
STRAVA_CLIENT_ID=your-strava-client-id
STRAVA_CLIENT_SECRET=your-strava-client-secret
```

## Banco de Dados

O SQL completo está em:

```text
supabase/schema.sql
```

Depois execute também:

```text
supabase/seed_system_exercises.sql
```

Esse seed cria a biblioteca oficial Hypertro com exercícios pré-prescritos, dicas, músculos, equipamento, séries/reps padrão e imagens geradas pela rota interna `/exercise-art/[slug]`.

Para anexar os vídeos de referência aos exercícios oficiais, execute depois:

```text
supabase/update_system_exercise_videos.sql
```

Esse SQL preenche `video_url` com os links enviados. Links diretos do YouTube são exibidos como embed na tela de treino; links de busca do YouTube ficam como referência externa com fallback para imagem.

Se o projeto já estiver criado e você quiser liberar apenas uploads de avatar e conexão Strava, execute também:

```text
supabase/avatar-storage.sql
supabase/connected-accounts-strava.sql
```

## Imagens Premium dos Exercícios

O app também tem um pipeline para gerar imagens realistas em lote com a API de imagens da OpenAI e salvar os arquivos em:

```text
public/exercise-images/
```

Primeiro gere o plano, sem consumir API:

```bash
npm run exercise-images:plan
```

Esse comando cria:

- `public/exercise-images/prompts.jsonl`: um prompt por exercício pré-cadastrado.
- `supabase/update_system_exercise_images.sql`: SQL para apontar os exercícios oficiais para `/exercise-images/*.png`.

Para gerar as imagens, configure `OPENAI_API_KEY` localmente e execute em lotes:

```bash
npm run exercise-images:generate -- --limit 10
npm run exercise-images:generate -- --offset 10 --limit 10
```

O gerador usa por padrão `gpt-image-2`, qualidade `high`, tamanho `1024x1024`, salva um PNG por exercício e pula arquivos já existentes. Depois que todos os arquivos estiverem gerados e publicados no deploy, rode `supabase/update_system_exercise_images.sql` no Supabase.

Também dá para gerar apenas um exercício:

```bash
npm run exercise-images:generate -- --only "Supino Reto Barra"
```

### Alternativa usando ChatGPT Plus

Se você não tiver billing ativo na OpenAI API, use o ChatGPT Plus manualmente:

```bash
npm run exercise-images:chatgpt
```

Esse comando cria prompts separados por grupo muscular em:

```text
public/exercise-images/chatgpt-prompts/
```

Abra `public/exercise-images/chatgpt-prompts/index.md`, escolha um grupo muscular, copie o prompt de cada exercício no ChatGPT Plus, baixe a imagem gerada e coloque o arquivo em:

```text
public/exercise-images/inbox/
```

Use o nome sugerido no arquivo de prompts, por exemplo:

```text
001-abs-bike-ou-abdominal-bike.png
```

Depois importe tudo para o app:

```bash
npm run exercise-images:import
```

O importador copia as imagens para `public/exercise-images/`, gera um relatório em `public/exercise-images/import-report.json` e cria o SQL `supabase/update_imported_exercise_images.sql`. Rode esse SQL no Supabase depois de importar as imagens.

Ele cria:

- `profiles`
- `exercises`
- `workouts`
- `workout_exercises`
- `workout_sessions`
- `workout_session_sets`
- `body_measurements`
- `goals`
- `user_settings`

Na tabela `exercises`, os exercícios oficiais usam:

- `is_system = true`
- `user_id = null`

Os exercícios criados pelo aluno usam:

- `is_system = false`
- `user_id = auth.uid()`

Também inclui:

- foreign keys
- constraints
- índices
- triggers de `updated_at`
- trigger para criar `profiles` e `user_settings` após cadastro
- Row Level Security em todas as tabelas
- policies para `select`, `insert`, `update` e `delete` por `auth.uid() = user_id`

### Atualizacao de onboarding e métricas

Para habilitar a coleta inicial de dados do usuário, rode também:

```sql
-- Supabase SQL Editor
-- arquivo: supabase/onboarding-metrics.sql
```

Esse SQL adiciona campos de nascimento, sexo, nível de atividade, objetivo principal, prazo do objetivo, conclusão do onboarding e novas medidas corporais como pescoço e panturrilha.

## Funcionalidades

### Autenticação

- Cadastro com e-mail e senha
- Login
- Login social com Google e Apple via Supabase OAuth
- Logout
- Recuperação de senha
- Rotas protegidas
- Isolamento por usuário via Supabase RLS

### Exercícios

- Criar exercício em wizard de etapas
- Editar exercício
- Excluir exercício
- Listar e filtrar por grupo muscular
- Campos para imagem, vídeo, dicas, músculos, equipamento, nível e mecânica

### Treinos

- Criar treino
- Editar treino
- Excluir treino
- Selecionar exercícios
- Definir dias da semana
- Prescrever séries, reps e descanso

### Execução de Treino

- Timer total
- Progresso do treino
- Exercício atual
- Registro de carga, reps e descanso por série
- Concluir série
- Avançar ou voltar exercício
- Finalizar treino e salvar histórico real

### Estatísticas

- Kcal estimadas
- Tempo total de treino
- Quantidade de treinos
- Quantidade de exercícios
- Volume total
- Volume semanal em gráfico
- Frequência de treinos
- Evolução de carga
- Grupos musculares mais treinados

### Metas

- Criar meta
- Editar meta
- Excluir meta
- Acompanhar progresso
- Tipos: peso, frequência, carga, tempo e massa muscular

### Perfil

- Editar nome, foto, altura, peso e meta principal
- Registrar medidas corporais
- Configurar unidades, notificações, lembretes e tema
- Conectar/desconectar Strava para futuras importações de cardio
- Sair da conta

## Verificação

```bash
npm run build
npm run lint
```

O lint pode alertar sobre uso de `<img>` em alguns pontos visuais e sobre `watch()` do React Hook Form com React Compiler. Não há erro bloqueante.

## Deploy Gratuito

### 1. Criar projeto Supabase

1. Acesse [supabase.com](https://supabase.com).
2. Crie uma conta ou faça login.
3. Clique em `New project`.
4. Escolha organização, nome do projeto e senha do banco.
5. Aguarde o provisionamento.

### 2. Executar SQL

1. No painel Supabase, abra `SQL Editor`.
2. Crie uma nova query.
3. Cole o conteúdo de `supabase/schema.sql`.
4. Execute.
5. Crie outra query.
6. Cole o conteúdo de `supabase/seed_system_exercises.sql`.
7. Execute para popular a biblioteca oficial de exercícios.

### 3. Configurar autenticação

1. Vá em `Authentication > Providers`.
2. Ative `Email`.
3. Ative `Google` e `Apple` se quiser login social.
4. Configure as credenciais OAuth de cada provedor no Supabase.
5. Para desenvolvimento rápido, você pode desativar confirmação de e-mail.
6. Em produção, mantenha confirmação ativa se quiser validação por e-mail.
7. Em `Authentication > URL Configuration`, configure:
   - Site URL: URL da Vercel depois do deploy.
   - Redirect URLs: `http://localhost:3000/**` e `https://seu-app.vercel.app/**`.

O app usa o callback:

```text
https://seu-app.vercel.app/auth/callback
```

No Google/Apple, configure também a URL de callback exigida pelo Supabase para o seu projeto:

```text
https://your-project-ref.supabase.co/auth/v1/callback
```

### 3.1 Configurar Strava

1. Acesse o painel de API do Strava.
2. Crie um app.
3. Configure o callback/redirect para:

```text
https://seu-app.vercel.app/api/strava/callback
http://localhost:3000/api/strava/callback
```

4. Copie `Client ID` e `Client Secret`.
5. Adicione na Vercel e no `.env.local`:

```env
STRAVA_CLIENT_ID=...
STRAVA_CLIENT_SECRET=...
```

6. Execute `supabase/connected-accounts-strava.sql` se seu banco já existia antes dessa integração.

### 4. Pegar URL e anon key

1. Vá em `Project Settings > API`.
2. Copie:
   - `Project URL`
   - `anon public key`
3. Use esses valores em `.env.local` e depois na Vercel.

### 5. Criar repositório GitHub

```bash
git init
git add .
git commit -m "feat: add hypertro app"
```

Crie um repositório no GitHub e envie:

```bash
git remote add origin https://github.com/seu-usuário/hypertro.git
git branch -M main
git push -u origin main
```

### 6. Importar na Vercel

1. Acesse [vercel.com](https://vercel.com).
2. Clique em `Add New > Project`.
3. Importe o repositório GitHub.
4. Framework detectado: Next.js.

### 7. Configurar variáveis de ambiente

Na Vercel, adicione:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_SITE_URL=https://seu-app.vercel.app
STRAVA_CLIENT_ID=your-strava-client-id
STRAVA_CLIENT_SECRET=your-strava-client-secret
```

### 8. Fazer deploy

Clique em `Deploy`. Ao finalizar, a Vercel mostrará a URL pública.

### 9. Ajustar redirect no Supabase

Volte ao Supabase e inclua a URL final da Vercel em:

```text
Authentication > URL Configuration > Redirect URLs
```

Use:

```text
https://seu-app.vercel.app/**
```

### 10. Acessar pelo celular

Abra a URL da Vercel no navegador do celular. O layout é mobile-first e funciona como app responsivo.

### 11. Instalar como PWA

No celular:

- Chrome/Android: menu do navegador > `Adicionar à tela inicial`.
- Safari/iPhone: compartilhar > `Adicionar à Tela de Início`.

O app inclui `manifest.webmanifest`, `icon.svg` e `sw.js`.

## Uso Inicial

1. Crie uma conta.
2. Cadastre exercícios em `Exercícios > Novo`.
3. Use a biblioteca Hypertro ou cadastre exercícios próprios em `Exercícios > Novo`.
4. Crie um treino em `Treinos > Novo`.
5. Inicie o treino.
6. Registre carga e repetições por série.
7. Finalize o treino.
8. Veja dados reais em `Estatísticas`.
9. Configure perfil, medidas e metas.
