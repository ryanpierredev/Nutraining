# Atualizações pelo GitHub

Código, migrações, scripts e documentação devem ser alterados no Git e revisados no GitHub. No EC2, apenas baixe a versão aprovada e execute os comandos versionados. Nunca edite JavaScript ou SQL diretamente no servidor. Senhas e configurações específicas da máquina permanecem no `api/.env` ignorado pelo Git; nunca as publique.

## Pré-requisitos existentes

- Checkout na branch `main`, sem alterações locais, com acesso de leitura ao GitHub.
- Node.js 24 e npm; PostgreSQL existente com backup antes da atualização. Se o Node global for anterior à versão 24, execute `bash scripts/setup-node24.sh`. O script baixa o binário oficial de nodejs.org por HTTPS e verifica SHA-256; suporta Linux x64 e arm64. Instala em `.runtime/` (ignorado pelo Git), sem sudo, sem alterar `/usr/bin/node` e sem modificar o perfil do shell. Instalação e atualização da API selecionam esse runtime automaticamente.
- `api/.env` com PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD e PORT existentes.
- Usuário do banco com permissão para aplicar migrações (ALTER TABLE). Não execute testes no banco de produção.
- Nginx existente encaminhando para `127.0.0.1:3101`. O serviço abaixo fixa essa porta e não modifica Nginx, certificados ou outros aplicativos.

## Instalar o serviço pela primeira vez

Após integrar esta branch à `main`, em `/home/ubuntu/apps/nutraining-git`, como usuário `ubuntu`:

```bash
git pull --ff-only origin main
bash scripts/setup-node24.sh
bash scripts/install-ec2-service.sh
```

Faça backup do banco antes de executar. O instalador exige `api/.env` existente e checkout limpo, instala dependências, aplica migrações e instala a unidade `nutraining-api.service` a partir do template versionado em `deploy/`. Usa o caminho real do checkout e do Node, executa como o usuário atual e habilita a inicialização após reboot. Recusa sobrescrever uma unidade existente ou usar a porta 3101 se estiver ocupada. Não executa como root; usa sudo apenas para configurar systemd. Verifica a execução com `sudo -n true`, sem solicitar senha. Em EC2 com `NOPASSWD: ALL`, não é necessário definir senha para o usuário ubuntu.

A porta 3101 é fixada pelo serviço, independentemente do PORT no `.env`, pois é o destino do Nginx existente. O PostgreSQL continua usando as variáveis PG do `.env`. Nenhuma senha é escrita na unidade. Se a primeira inicialização falhar, consulte os logs abaixo e corrija a causa; use o script de atualização para tentar novamente com a unidade já instalada.

```bash
sudo systemctl status nutraining-api.service --no-pager
sudo journalctl -u nutraining-api.service -n 50 --no-pager
curl --fail http://127.0.0.1:3101/health
```

Atualizações da configuração da unidade também devem ser feitas no template pelo Git e instaladas explicitamente após revisão. O script de atualização comum reinicia a unidade existente; não reinstala o template.

## Manter a API rodando no EC2

Se a unidade já estiver instalada, aplique a política de reinício pelo checkout do EC2:

```bash
cd ~/apps/nutraining-git
git pull --ff-only origin main && bash scripts/ensure-ec2-service.sh
```

O script habilita o serviço no boot e confirma que a API consegue acessar o PostgreSQL. Se o processo encerrar sozinho, o systemd tentará iniciá-lo de novo a cada 5 segundos. Se já estiver rodando, aplicar essa configuração não requer reiniciá-lo. O EC2 precisa permanecer ligado para servir o aplicativo.

### Conferir a conexão pelo Android

O APK usa HTTPS. Mesmo com a API local saudável, o Android recusa um certificado vencido, uma cadeia incompleta ou um certificado que não corresponda ao endereço do APK. Confira as duas conexões:

```bash
curl -fsS http://127.0.0.1:3101/health
curl -fsS --connect-to 3.142.79.208:9443:127.0.0.1:9443 https://3.142.79.208:9443/health
```

O segundo comando testa o Nginx local preservando a verificação TLS do endereço usado no APK. Se ele falhar no certificado, confira os dados públicos do certificado servido:

```bash
openssl s_client -connect 127.0.0.1:9443 </dev/null 2>/dev/null |
  openssl x509 -noout -dates -issuer -ext subjectAltName
```

O Nginx deve servir a cadeia completa do certificado, e o certificado precisa estar válido para o IP do APK. O Nutraining usa a instalação dedicada em `/opt/nutraining-certbot`, com o cadastro `nutraining-ip` em `/etc/letsencrypt-nutraining`. O timer padrão `certbot.timer` usa outra pasta de configuração e não renova esse certificado.

### Renovar o certificado do Nutraining

Se o certificado estiver vencido, execute no EC2:

```bash
sudo /opt/nutraining-certbot/bin/certbot renew \
  --config-dir /etc/letsencrypt-nutraining \
  --work-dir /var/lib/letsencrypt-nutraining \
  --logs-dir /var/log/letsencrypt-nutraining \
  --cert-name nutraining-ip &&
sudo nginx -t &&
sudo systemctl reload nginx
```

Repita o teste HTTPS com `curl` acima. Mantendo o mesmo endereço, o APK instalado pode voltar a conectar sem uma nova versão.

Para instalar a renovação automática dedicada, execute:

```bash
cd ~/apps/nutraining-git
git pull --ff-only origin main && bash scripts/install-ec2-tls-renewal.sh
```

O timer verifica o certificado duas vezes por dia. Quando o Certbot renova `nutraining-ip`, o hook valida e recarrega o Nginx. O desafio webroot existente usa `/var/www/nutraining-acme` e precisa continuar acessível pela porta 80. Para conferir a última execução, use `sudo journalctl -u nutraining-tls-renew.service -n 40 --no-pager`.

## Atualizar o EC2

Após o merge no GitHub, dentro do checkout no servidor:

```bash
git pull --ff-only origin main
bash scripts/update-ec2.sh
```

O serviço padrão é `nutraining-api.service`; para outro serviço existente, passe `API_SERVICE=nome.service`. O script confirma a branch e o checkout limpo, atualiza pelo Git, instala as dependências com lockfile, aplica migrações pendentes, reinicia a unidade e verifica a API e sua conexão ao PostgreSQL. Precisa da permissão de reinício via sudo. O primeiro `git pull` baixa também a versão atual do próprio script.

As migrações têm transação e bloqueio contra execução simultânea. A 001 é ignorada no banco já preparado; a 002 acrescenta `admin`; a 003 cria vínculos, planos, atividades, hidratação e evolução. A 004 adiciona preferências, fotos de perfil, origem do cadastro, identificação de sessões e planos fixos. A 005 registra cadastros feitos por profissionais e pela configuração inicial do servidor. A 006 cria o histórico de cargas por exercício. A 007 prepara a edição de planos e preserva os vínculos com os registros anteriores. A 008 adiciona as repetições feitas ao histórico de exercícios. As migrações preservam usuários existentes. Não remova tabelas nem reaplique SQL manualmente. Se uma migração falhar, o script para antes do reinício. Investigue a falha antes de tentar novamente. Não há reversão automática de schema.

## Primeiro administrador

Se já houver uma conta para o primeiro administrador, promova-a no EC2 usando o e-mail:

```bash
cd api
../.runtime/node/bin/node --env-file=.env bootstrap-admin.mjs seu-email@example.com
```

Se optou por Node 24 global, use `node` em vez de `../.runtime/node/bin/node`. O comando promove a conta existente e revoga suas sessões. Faça login novamente para abrir o painel. Ele recusa nova promoção se já existir administrador. Depois, novos administradores são cadastrados pelo painel. Nenhuma senha é recebida pela linha de comando.

Se ainda não existir uma conta para o primeiro administrador, com as migrações aplicadas, execute:

```bash
cd ~/apps/nutraining-git
source scripts/node-runtime.sh
cd api
read -rsp 'Senha inicial (12 a 128 caracteres): ' nutraining_initial_password && printf '\n' && printf '%s\n' "$nutraining_initial_password" | node --env-file=.env bootstrap-admin.mjs --create email@example.com "Nome do administrador"
unset nutraining_initial_password
```

O cadastro público está disponível para personal e nutricionista na tela de login. O administrador também cria profissionais e alunos pelo painel. Personal e nutricionista podem criar alunos em **Ajustes → Cadastrar aluno**.

## Aplicativo

A atualização da API no EC2 não distribui uma nova versão do aplicativo. Para desenvolver a interface atualizada, no computador de desenvolvimento, baixe o mesmo Git:

```bash
git pull --ff-only origin main
cd mobile
npm ci
npx expo start
```

Configure `mobile/.env.local` com `EXPO_PUBLIC_API_URL` apontando para o HTTPS da API. A distribuição de um novo APK/build iOS segue o fluxo de publicação mobile, fora do script do EC2.

## Validação em banco isolado de desenvolvimento

Com as variáveis PG apontando para um banco local de teste:

```bash
cd api
node migrate.mjs
PORT=3101 node server.mjs
# Em outro terminal com as mesmas variáveis PG:
node test-admin.mjs
node test-auth.mjs
```

`test-admin.mjs` exige banco sem administradores; cria e remove suas próprias contas. Não o execute em produção. Valide também `npm run lint` e `npx tsc --noEmit` em `mobile/`.
