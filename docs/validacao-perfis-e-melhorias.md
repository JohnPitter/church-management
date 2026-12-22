# Validação de perfis e melhorias de acesso

## Configuração

- Em **Gerenciar Permissões → Perfis Personalizados**, edite o perfil Parceiros e conceda **Visualizar** nos indicadores que a instituição pode consultar. Os módulos são **Assistidos · Indicadores**, **ONG · Indicadores**, **Pedagogia ONG · Indicadores** e **Pedagogia Igreja · Indicadores**. Pedagogia da ONG e da Igreja têm permissões independentes. Revise as concessões antigas de Gerenciar que foram usadas para abrir relatórios. O usuário aprovado vê o atalho **Indicadores** no painel.
- O perfil padrão **Secretário** recebe **Criar** em **ONG · Cadastro de voluntários**. O atalho abre só o formulário. O registro entra como pendente. A gestão de voluntários e o financeiro dependem das respectivas permissões.
- Em **Finanças → Departamentos → Histórico**, **Editar** requer a ação **Editar** de Finanças e **Excluir** requer a ação **Excluir**. A correção exige motivo. A exclusão cancela o lançamento, retira seu efeito do saldo e mantém o registro no histórico. Transferências movem as duas contrapartidas juntas. Se uma transferência antiga não puder ser associada pelos registros e pela referência, a operação é recusada sem alterar o saldo.

## O que foi corrigido

- Cadastro administrativo exige usuário aprovado e só permite ao secretário criar contas de membro. Mudança de perfil, desativação e exclusão por terceiros continuam na administração autorizada.
- A atualização de permissões acompanha o usuário e a configuração do perfil. Múltiplas telas podem observar a mesma conta sem cancelar a assinatura umas das outras.
- Perfis personalizados passam a usar a configuração ativa, inclusive no servidor da Pedagogia. Gravações protegidas por concessões de módulo verificam a ação. Revogações explícitas são aplicadas na resolução das novas capacidades.
- Uploads administrativos de imagens da igreja, da ONG e de transmissões passam pelas permissões correspondentes.
- O gerenciamento da ONG e o financeiro da ONG passaram a ter módulos distintos. Um perfil personalizado que já operava o financeiro por uma concessão antiga da ONG precisa de concessão explícita em **ONG · Financeiro**.
- Indicadores são calculados no backend. A tela atualiza quando o Firestore recebe um sinal de mudança das fontes, sem entregar registros de famílias, voluntários, doadores ou alunos. Os resumos atuais usam o histórico disponível. Pedagogia usa a metodologia de avaliação existente para o período e ciclo da avaliação mais recente.
- As operações financeiras leem o saldo dentro da transação. Correções são autorizadas em Cloud Functions e registradas com autor, motivo, horário e valores. A gravação direta de um lançamento já aprovado foi fechada nas regras.

## Verificação e publicação

Use Java 21 para o emulador. A matriz dedicada roda com `npm run test:rbac:emulator`. Os testes do frontend rodam com `npm test -- --watchAll=false --runInBand`. O Playwright usa Auth, Firestore e Functions no projeto fictício `demo-e2e`. Depois de alterar o frontend, prepare o build dos testes com `E2E_REBUILD=1` ou regenere `e2e/.build` com a configuração de emuladores.

A publicação precisa incluir Hosting, regras do Firestore, Storage e Cloud Functions. Antes de conceder acesso em produção, confirme quais organizações e relatórios pertencem à parceria e quais perfis já usam o financeiro da ONG. A revisão não acessou contas nem dados de produção.


O serviço financeiro de departamentos já excede 400 linhas e contém operações extensas de transferência e relatório. Uma divisão futura pode extrair a persistência dos lançamentos e transferências sem alterar os contratos consumidos pelas telas.
