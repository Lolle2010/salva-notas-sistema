# Sistema Salva-Notas · Documento do projeto

> Este arquivo é a especificação completa do sistema. Leia inteiro antes de escrever qualquer código.
> Quem vai usar é a Carolle, dona da Salva-Notas. Ela não programa: explique cada passo em português simples, peça uma coisa de cada vez e espere ela confirmar antes de seguir.
> Toda comunicação com a Carolle é em português do Brasil.

---

## 1. O que é a Salva-Notas

A Salva-Notas é um negócio de uma pessoa só (MEI) que produz e corrige trabalhos acadêmicos no padrão ABNT: TCC do zero, artigos, correção + formatação + retirada de IA, Pacote Pré-Banca (slides + roteiro + 50 perguntas da banca com respostas), relatórios antiplágio, pós-graduação (TCC de especialização/MBA, pré-projeto de mestrado), horas complementares.

- Quase todos os clientes chegam pelo TikTok. Também há prospecção ativa no Instagram, no Threads e no TikTok, feita por um agente chamado Muse.
- Todo o atendimento acontece pelo WhatsApp Business, no número da empresa.
- A produção dos arquivos é feita pela Carolle com ajuda do Claude (em outro chat). Este sistema **não** precisa produzir TCC. Ele organiza, atende, cobra, guarda e entrega.
- **Horas complementares** são aceitas.
- **Serviço que NÃO é mais aceito:** estágio (documentação e relatórios). Quem pedir recebe uma resposta educada oferecendo TCC, artigo, correção, Pré-Banca ou horas complementares.

## Endereços do sistema (já no ar)

- Painel: https://salva-notas-sistema.vercel.app (publicado pela Vercel, atualiza sozinho a cada mudança no GitHub, pasta `painel`)
- Banco: projeto Supabase `brlfxnjinenlrvotrzgb` (migrações em `supabase/migrations`)
- Login do painel: suportesalvanotas@gmail.com (único usuário com acesso)

## 2. Objetivo do sistema

Substituir o app atual (um painel simples, com dados exportados na pasta `dados/`) por um sistema completo, no qual tudo se atualiza sozinho:

1. Um **banco de dados** central com clientes, trabalhos, arquivos, notas, pagamentos, entregas, tarefas e leads.
2. Um **painel web** (funciona no celular como app, via PWA) para a Carolle ver e mexer em tudo.
3. **Integração com o WhatsApp oficial** (Cloud API com coexistência), mantendo o WhatsApp Business no celular dela.
4. Um **agente de atendimento** feito com o Claude Agent SDK, que lê as mensagens, atualiza o banco, sugere ou envia respostas, registra pagamentos e entrega arquivos.

## 3. Pilha técnica recomendada

Use esta pilha, a menos que a Carolle peça outra coisa:

| Parte | Tecnologia | Por quê |
|---|---|---|
| Banco, arquivos, login e tempo real | **Supabase** (Postgres + Storage + Auth + Realtime) | Tudo num lugar só, com plano grátis pra começar |
| Painel | **Next.js** (App Router, TypeScript) + Tailwind, publicado na **Vercel** | Rápido, funciona no celular, deploy simples |
| Agente e webhooks | Serviço **Node.js/TypeScript** com o **Claude Agent SDK**, hospedado no **Railway** (ou Render/Fly) | Fica ligado 24 h |
| WhatsApp | **WhatsApp Cloud API com coexistência**, por um provedor oficial (sugestão: **360dialog**) | Mantém o app no celular, sem risco de banimento |
| IA | **API da Anthropic** com chave de API paga por uso | A assinatura Pro/Max do Claude não pode ser usada em robôs |
| Pagamentos (fase 4) | API do **PagBank** com aviso de Pix recebido, se existir para a conta dela. Se não existir, avaliar Asaas ou Mercado Pago | Confirmar Pix sem olhar comprovante |

### Regras de segurança (obrigatórias)

- Todas as chaves e senhas ficam em variáveis de ambiente (`.env`), **nunca** no código e nunca no Git. Crie `.env.example` sem valores.
- O painel exige login. Só a Carolle tem acesso (Supabase Auth, e-mail + senha, ou link mágico). Ative Row Level Security em todas as tabelas.
- Os dados de clientes são pessoais (nome, telefone, curso). Siga a LGPD: nada público, buckets privados, links de arquivo assinados e com validade curta.
- **CPF é guardado**, porque é imprescindível para autenticar os certificados de horas complementares. Ele fica numa tabela separada e protegida (`clientes_cpf`), aparece mascarado no painel (ex.: `***.***.***-12`) com um botão para a Carolle ver o número completo, e o agente nunca repete o CPF em mensagens nem o coloca em notas, rascunhos ou relatórios.
- O sistema **nunca** guarda RG, logins de portal, senhas nem número de cartão de cliente. Se o agente receber login de portal da faculdade, ele avisa a Carolle e não salva.
- Backup diário do banco (o Supabase faz, confirme se está ligado).
- O agente nunca envia e-mail. Se algum dia houver e-mail, ele só cria rascunho.

## 4. Modelo de dados

Crie as tabelas abaixo no Supabase (com migrações versionadas). Nomes em português, sem acento, `snake_case`.

### clientes
- `id`, `nome`, `whatsapp` (formato E.164, único), `outros_numeros` (array), `instagram`, `tiktok`
- `curso`, `faculdade`, `cidade_uf`, `orientador`, `periodo`
- `origem` (tiktok, instagram, threads, indicacao, muse, base_antiga, outro)
- `ja_foi_cliente` (bool), `observacoes_gerais` (texto livre)
- `criado_em`, `atualizado_em`

### clientes_cpf (separada e protegida)
- `cliente_id` (um CPF por cliente), `cpf` (só os 11 números, validado), `criado_em`, `atualizado_em`
- O agente salva o CPF com a ferramenta `registrar_cpf` quando o cliente envia.

### trabalhos (um cliente pode ter vários)
- `id`, `cliente_id`
- `tipo` (tcc_zero, artigo, correcao_formatacao_ia, pre_banca, antiplagio, pos_graduacao, pre_projeto, outro)
- `titulo_tema`, `paginas`, `norma` (ABNT, APA, Vancouver, RASBRAN, manual da faculdade)
- `valor_total`, `taxa_urgencia_pct`, `desconto_pct`
- `status` (orcamento, agendado, em_producao, pronto, entregue, aguardando_pagamento, correcao, concluido, cancelado)
- `prazo_entrega` (data e hora), `data_banca` (data e hora, quando houver)
- `correcoes_gratuitas` (bool; padrão verdadeiro, exceto slides de Pré-Banca)
- `criado_em`, `atualizado_em`

### notas (pedidos e combinados, bem descritos)
- `id`, `trabalho_id`, `categoria` (pedido_do_cliente, manual_faculdade, correcao_orientador, combinado_prazo, combinado_valor, observacao)
- `texto` (markdown), `origem` (agente, carolle), `mensagem_id` (link para a mensagem que gerou a nota, se houver)
- `criado_em`

### arquivos
- `id`, `trabalho_id`, `grupo` (recebido, pronto, entregue, relatorio)
- `etapa_pronto` (aguardando_aprovacao, aprovado, agendado), só quando `grupo = pronto`
- `nome_arquivo`, `tipo_mime`, `tamanho`, `caminho_storage`
- `versao` (1, 2, 3…), `descricao` (ex.: "versão final", "correção da orientadora")
- `agendado_para` (data e hora do envio, quando agendado)
- `enviado_em` (quando foi entregue), `mensagem_whatsapp_id`
- `criado_em`

Regra: quando um arquivo do grupo `pronto` é enviado ao cliente, ele passa automaticamente para `entregue`, com `enviado_em` preenchido.

### pagamentos
- `id`, `trabalho_id`, `valor`, `parte` (entrada_50, final_50, integral, urgencia, outro)
- `forma` (pix, credito_link, debito, outro), `banco` (padrão PagBank para Pix), `data_hora`
- `comprovante_arquivo_id`, `status` (confirmado, a_conferir)
- `liquido` (valor recebido depois de taxas, quando for cartão)

### entregas (agenda)
- `id`, `trabalho_id`, `descricao`, `prazo` (data e hora), `status` (agendada, pronta, entregue, atrasada)
- `entregue_em`

### mensagens (espelho do WhatsApp)
- `id`, `cliente_id`, `direcao` (entrada, saida), `autor` (cliente, carolle_app, agente)
- `tipo` (texto, imagem, documento, audio, video), `conteudo`, `midia_arquivo_id`
- `wa_message_id`, `status_envio`, `criado_em`

### historico (linha do tempo da ficha)
- `id`, `cliente_id`, `trabalho_id`, `evento` (cliente_criado, pagamento_recebido, arquivo_recebido, arquivo_pronto, arquivo_entregue, correcao_pedida, status_mudou, nota_adicionada…), `descricao`, `criado_em`

Gere eventos de histórico automaticamente (triggers ou na camada do serviço).

### rascunhos (respostas sugeridas pelo agente)
- `id`, `cliente_id`, `texto`, `anexos` (array de `arquivo_id`), `motivo`, `status` (pendente, aprovado, editado, descartado, enviado), `criado_em`

### pendencias_carolle ("Somente Carolle")
- `id`, `cliente_id`, `assunto`, `detalhe`, `prioridade`, `resolvida` (bool), `criado_em`

### leads (prospecção do Muse)
- Os leads ficam separados por rede social: `canal` (instagram, tiktok, whatsapp, threads, outro). O mesmo @ pode existir em redes diferentes; dentro da mesma rede, não duplica.
- Mesmas colunas da planilha que o Muse gera: `prioridade`, `lead` (@ ou número de WhatsApp), `canal`, `data_banca`, `sinal`, `evidencia` (link), `angulo_abordagem`, `status`, `proximo_passo`
- Mais: `cliente_id` (quando o lead vira cliente), `respondeu_em`, `fechou` (bool)
- Tela de importação de CSV (upload da planilha do Muse, sem duplicar leads pelo @).

### tarefas
- `id`, `titulo`, `area` (trabalho, casa, pessoal), `data`, `hora`, `feito`, `trabalho_id` (opcional)

### modelos_mensagem (as respostas rápidas do WhatsApp)
- `id`, `atalho` (ex.: `/pix`, `/entregatcc`, `/tcc20pgs`), `texto`, `variaveis` (ex.: `{valor}`), `uso` (orcamento, entrega, cobranca, pix, outro)
- A Carolle cola aqui os textos das respostas rápidas que ela usa hoje. As respostas rápidas do app não passam pela API, então o sistema precisa das próprias cópias.

### configuracoes
- Preços e regras de negócio editáveis pela Carolle (seção 7), meta de faturamento do mês, horários de silêncio.

## 5. Telas do painel

Visual limpo e bonito, fácil de ler no celular. Nada de informação solta ou etiquetas que só dão a entender algo. Português em tudo.

1. **Hoje** (tela inicial)
   - Entregas de hoje e de amanhã, com horário.
   - **Prontos pra entregar:** arquivos aguardando aprovação, aprovados e agendados.
   - **Esperando resposta:** clientes que mandaram mensagem e ainda não foram respondidos (com quanto tempo faz).
   - **Rascunhos do agente** para aprovar com um toque (aprovar, editar, descartar).
   - **Somente Carolle:** pendências que só ela resolve.
   - **Pagamentos pendentes:** quem recebeu e não pagou o restante.
   - Faturamento do mês contra a meta (com enquadramento positivo, como "faltam R$ X para a meta", nunca "está pesando").
2. **Clientes:** lista com busca e filtro por status. Também em quadro (kanban) por status do trabalho.
3. **Ficha do cliente:** com estas abas:
   - **Resumo:** dados do cliente e do trabalho, valor, pago, falta pagar, prazo, banca, status.
   - **Pedidos e notas:** tudo o que o cliente pediu, regras do manual, correções do orientador e combinados. Editável.
   - **Arquivos:** quatro grupos (Recebidos, Prontos, Entregues, Relatórios). Prontos mostra a etapa (aguardando aprovação, aprovado, agendado com data e hora). Entregues mostra versão e data/hora do envio. Upload por arrastar, download e pré-visualização de PDF.
   - **Histórico:** linha do tempo de tudo o que aconteceu.
   - **Pagamentos:** com comprovantes anexados.
   - **Conversa:** a conversa do WhatsApp espelhada, com caixa para responder pelo sistema e botão para usar um modelo de mensagem.
4. **Agenda:** calendário de entregas e bancas, com quantas entregas há em cada dia. Não existe limite de entregas por dia.
5. **Financeiro:** faturamento por dia, semana e mês, por tipo de serviço e por origem do cliente; a receber; meta do mês.
6. **Leads:** tabela do Muse com importação de CSV, filtros por data de banca e prioridade, e funil (abordado, respondeu, orçamento, fechou). Mostra a taxa de conversão real.
7. **Tarefas:** lista por área (trabalho, casa, pessoal), com data e hora.
8. **Configurações:** preços, regras, modelos de mensagem, meta do mês, horário de silêncio do agente.
9. **Relatório do dia:** parecer automático (seção 9).

## 6. O agente de atendimento

Feito com o **Claude Agent SDK** (TypeScript), num serviço que recebe os webhooks do WhatsApp.

### Como ele funciona
1. Chega uma mensagem pelo webhook. O serviço salva a mensagem e a mídia (mídia vai para Storage e vira `arquivo` do grupo `recebido` no trabalho em aberto do cliente).
2. O agente lê a **conversa inteira** do cliente e a ficha antes de decidir qualquer coisa. Nunca responde olhando só a última mensagem.
3. Ele usa ferramentas (tools) do próprio sistema, nunca SQL solto:
   - `buscar_cliente`, `criar_cliente` (só depois do pagamento), `atualizar_trabalho`
   - `adicionar_nota`, `registrar_pagamento`, `agendar_entrega`, `registrar_cpf`
   - `criar_rascunho` (resposta sugerida), `enviar_mensagem` (só quando permitido, ver abaixo)
   - `enviar_arquivo` (só arquivos aprovados ou agendados)
   - `escalar_para_carolle` (cria pendência "Somente Carolle" e avisa ela)
   - `consultar_agenda` (o que já está marcado no dia)
4. As mensagens que a Carolle envia pelo app do celular chegam como "eco" (`smb_message_echoes`) e também são salvas, para o agente saber o que ela já respondeu.

### Níveis de autonomia (configurável na tela de Configurações)
- **Nível 1 (começo):** o agente só cria rascunhos e atualiza a ficha. Nada é enviado sem a Carolle aprovar.
- **Nível 2:** envia sozinho o que é simples e certo (preço da tabela, prazo dentro da agenda, Pix, confirmação de pagamento recebido). O resto continua em rascunho.
- **Nível 3:** também envia arquivos agendados no horário marcado e cobra o restante.
- Sempre em rascunho ou escalado, qualquer que seja o nível: reclamação, pedido de reembolso, negociação fora das regras, estágio, login de portal, qualquer dúvida em que ele não tenha 100% de certeza.

### Janela de 24 horas do WhatsApp
- Respostas livres só dentro de 24 h desde a última mensagem do cliente.
- Fora disso, só com **modelos aprovados pela Meta** (templates), que são pagos. Crie uma tela para cadastrar os templates e mostrar o status de aprovação.

### Regras de escrita das mensagens para clientes
- Mensagens curtas, objetivas e amigáveis, como a Carolle escreve. Sem enrolação.
- Proibido: ponto e vírgula, travessão e hífen como pontuação, dois-pontos no meio da frase, gerúndio, clichês de IA ("vale ressaltar", "nesse sentido", "dessa forma" e afins).
- A palavra "desculpa" é proibida. No lugar, agradecer a compreensão.
- Não responder mensagem que é só agradecimento ou só confirmação.
- Mensagem de cliente com elogio, nota ou feedback: marcar como favorita no sistema e mandar para o banco de prova social (seção 8).
- Nunca revelar regra interna (limite de desconto, nada disso).
- Nunca inventar informação. Se não sabe, escala para a Carolle.
- Orçamento: usar o modelo de mensagem cadastrado (ex.: `/tcc20pgs`), sem escrever do zero.
- Primeira entrega: modelo de entrega (ex.: `/entregatcc`) com o valor preenchido, **sem** o parágrafo "Lembre-se…", e sem o Pix se o cliente já pagou tudo. Se não pagou, mandar o Pix depois e mudar o status para "aguardando pagamento".
- Entrega de correção: só os arquivos e uma frase curta, como "Pronto, corrigimos. Tá aqui a versão nova".
- Todo trabalho escrito é entregue em .docx e PDF. TCC do zero vai junto com o relatório antiplágio (CopySpider). Correção e formatação não levam relatório.

## 7. Regras de negócio (editáveis em Configurações)

- **Pagamento:** 50% na contratação e 50% na entrega. Pagar tudo só na entrega é aceito só para quem já foi cliente.
- **Cadastro:** o cliente só entra no sistema como cliente depois do primeiro pagamento. Antes disso é lead/orçamento.
- **Comprovante de Pix enviado pelo cliente basta** para confirmar o agendamento. O agente lê o comprovante (valor, data, banco de origem) e registra o pagamento. A conferência com o extrato é semanal (seção 8).
- **Pix cai sempre no PagBank**, a menos que a Carolle diga outro banco.
- **Preços:**
  - Correção + formatação + retirada de IA (pacote, as três juntas): R$ 10 por página; R$ 6 por página acima de 50 páginas.
  - TCC: orçamento pela quantidade de páginas (usar os modelos `/tccXXpgs`). Se for TCC, sempre perguntar a quantidade de páginas.
  - Pacote Pré-Banca: R$ 150. Confirmar a data da banca e combinar a entrega uns 4 dias antes dela. Slides de Pré-Banca não têm correção gratuita.
  - Valores sempre redondos, arredondando para baixo (188 → 180; 1.012 → 990).
  - Orçamento por link de crédito: usar o link de valor padronizado mais próximo.
- **Taxa de urgência:** de 15% a 30%, menor quanto maior o valor do trabalho. Só quando o cliente pedir prazo menor. Nunca oferecer antes.
- **Desconto no Pix:** no máximo 10%.
- **Cliente que insiste depois que a regra foi dada:** não negociar mais.
- **Correções gratuitas** sempre que a faculdade ou o orientador pedir, sem limite de quantidade (exceto slides do Pré-Banca).
- **Horas complementares (atividades complementares):** aceitas. Até 100h R$ 90; de 101h a 200h R$ 160; de 201h a 300h R$ 220; de 301h a 400h R$ 260. Acima de 400h ou outro tipo de atividade: pedir o manual da faculdade e escalar para a Carolle. Entrega em 8 dias úteis. Pix ou crédito em até 6x. Orçamento usando o modelo de mensagem cadastrado.
- **Meta de faturamento:** dezembro de 2026 = R$ 10.000.
- **Estágio:** não aceito. Resposta padrão: "Oi! No momento não estamos mais fazendo estágio, mas se precisar de ajuda com TCC, artigo, apresentação ou horas complementares, é com a gente."

## 8. Melhorias novas (processos que a Carolle ainda não faz)

Implemente como recursos ligáveis e desligáveis em Configurações:

1. **Formulário de briefing.** Link enviado ao cliente depois do pagamento, com curso, faculdade, orientador, tema, páginas, norma, prazo, data da banca e upload do TCC, do modelo de slide e do manual. Ao enviar, a ficha se preenche sozinha e os arquivos caem em Recebidos. Isso acaba com o vai e volta de perguntas no WhatsApp.
2. **Cobrança automática do restante.** Para trabalhos "aguardando pagamento": lembrete gentil 1 dia e 3 dias depois da entrega (template, se fora da janela de 24 h). Depois disso, vai para a Carolle.
3. **Recuperação de orçamentos.** Quem pediu orçamento e não fechou recebe um acompanhamento personalizado depois de 1, 3 e 7 dias, sempre tratando a objeção que a pessoa deu, com gatilhos de dor e urgência. Cada mensagem é um rascunho até o nível 2.
4. **Pós-venda.** Alguns dias depois da entrega final: pedir a nota e um feedback; oferecer o Pré-Banca para quem tem banca e ainda não comprou; pedir indicação.
5. **Programa de indicação.** Código por cliente, com desconto para quem indica e para quem é indicado. Registrar a origem "indicacao".
6. **Banco de prova social.** Feedbacks e notas dos alunos ficam numa galeria pronta para posts, com opção de gerar o print com o final do telefone e o sobrenome borrados.
7. **Confirmação automática de Pix e conciliação** (fase 4). Se a API do PagBank permitir aviso de Pix recebido, confirmar pagamentos sozinho. Além disso, a importação do extrato semanal (CSV/OFX) cruza com os pagamentos registrados e aponta diferenças.
8. **Agenda inteligente.** Ao combinar prazo, o agente consulta a agenda e já agenda a entrega.
9. **Parecer do dia.** Todo dia, às 22 h, um resumo para a Carolle (no painel e por WhatsApp para o número pessoal dela): o que entrou, o que foi entregue, quanto faturou, o que está pendente, quem precisa dela, e uma sugestão prática para o dia seguinte.
10. **Reativação da base antiga.** A Carolle tem 3 anos de contatos no WhatsApp. Importar a lista e mandar campanhas segmentadas por template oficial (ex.: "comece o TCC nas férias", pós-graduação), com envio espaçado e opção de sair da lista.
11. **Leads no mesmo funil.** O lead do Muse que responde vira orçamento e depois cliente, sem retrabalho. O painel mostra quantos leads viraram venda.

## 9. Fases de construção

Construa nesta ordem. Só passe para a próxima fase quando a Carolle testar e aprovar a atual.

### Fase 1 · Banco + painel + migração
- Criar o projeto Supabase, as tabelas, o login e o painel (todas as telas da seção 5, menos a conversa do WhatsApp).
- Importar os dados de `dados/trab.json` (trabalhos antigos) e `dados/tarefas.json` (tarefas). O formato atual de cada trabalho tem: `cliente`, `contato`, `curso` (às vezes com faculdade, orientador e tema juntos no mesmo texto), `tipo`, `valor`, `prazo`, `status`, `obs`, `entregas[]` (`desc`, `prazo`, `entregue`, `data_entrega`) e `pagamentos[]` (`valor`, `data`, `banco`, `forma`, `parte`). Separar o que der em colunas próprias e guardar o resto como nota. Normalizar status ("concluído" → concluido etc.).
- Upload manual de arquivos nas fichas.
- **Pronto quando:** a Carolle consegue abrir o painel no celular, ver os clientes antigos com histórico e pagamentos e cadastrar um cliente novo com arquivos.

### Fase 2 · WhatsApp oficial + agente em modo rascunho
- Ajudar a Carolle a criar a conta no provedor (360dialog) e fazer o onboarding de coexistência no número da Salva-Notas.
  - Antes de começar, avisar: o WhatsApp Web e o app de computador são desconectados na ligação (dá para conectar de novo, mas o app de Windows não manda eco); listas de transmissão viram só leitura; mensagens temporárias e de visualização única deixam de funcionar; o app precisa ser aberto no celular pelo menos a cada 13 dias; o número não pode estar ligado ao inbox do Meta Business Suite; mensagens enviadas pela API são cobradas pela Meta.
- Webhook recebendo mensagens e ecos, espelho da conversa na ficha, mídia salva em Recebidos.
- Agente em **nível 1**: só rascunhos, notas e atualização de ficha.
- Cadastrar os modelos de mensagem (a Carolle cola os textos).
- **Pronto quando:** por uma semana, os rascunhos do agente saem bons o suficiente para a Carolle aprovar quase sem editar.

### Fase 3 · Agente com autonomia + entregas pelo sistema
- Níveis 2 e 3, envio de arquivos agendados, troca automática de Prontos para Entregues, cobrança do restante, parecer do dia.
- **Pronto quando:** uma entrega agendada sai sozinha no horário certo e a ficha se atualiza sem ninguém mexer.

### Fase 4 · Pagamentos automáticos e melhorias
- Pix automático (se possível), conciliação de extrato, briefing, recuperação de orçamentos, pós-venda, indicação, banco de prova social, reativação da base.

## 10. Contas que a Carolle vai precisar criar

Peça cada uma só quando a fase precisar dela, explicando o passo a passo:

- **GitHub** (guardar o código), fase 1
- **Supabase**, fase 1
- **Vercel** (publicar o painel), fase 1
- **Railway** (servidor do agente), fase 2
- **Console da Anthropic** (chave de API paga por uso), fase 2
- **Meta Business** + **360dialog** (WhatsApp oficial com coexistência), fase 2
- **PagBank Developers** (se houver aviso de Pix), fase 4

## 11. Como trabalhar com a Carolle

- Uma etapa de cada vez. Diga o que vai fazer, faça, mostre o resultado e espere ela aprovar.
- Quando precisar que ela faça algo fora daqui (criar conta, copiar chave), dê o passo a passo numerado e curto.
- Nunca peça para ela colar senha ou chave no chat. Mostre onde colocar no arquivo `.env` ou no painel do serviço.
- Se algo der erro, explique em palavras simples o que aconteceu e o que você vai fazer.
- Antes de qualquer coisa que apague dados ou envie mensagem para cliente real, peça confirmação.
- Teste tudo com um número de teste antes de ligar no número real dos clientes.
