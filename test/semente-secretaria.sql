-- Acrescenta uma secretária ao banco semeado de permissões (grupo 'secretaria'): token tok-sec-sara-0000000000000000000000008
INSERT INTO docs (colecao,id,dados,atualizado) VALUES
('_usuarios','u7','{"nome":"Sara Secretaria","email":"sara@teste.local","papel":"secretaria","ativo":true}',1),
('_sessoes','64cfc47e3deb72f16433dd6e617a433b22e5f4f10f9a22b50f0f88baa0cfe8b7','{"usuario":"u7","criada":1,"ultimo":10794431299518,"expira":10794431299518,"rotulo":"teste"}',1);
