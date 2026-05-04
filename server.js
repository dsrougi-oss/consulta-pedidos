// =====================================================
//  Backend - Consulta de Pedidos via Notazz
//  Instale: npm install express node-fetch dotenv cors
//  Execute:  node server.js
// =====================================================

require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// -------------------------------------------------------
// CORS: coloque aqui o domínio do seu site em produção
// Ex: 'https://seusite.com.br'  ou '*' para qualquer origem
// -------------------------------------------------------
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json());

// -------------------------------------------------------
//  GET /pedidos?cpf=12345678900
// -------------------------------------------------------
app.get('/pedidos', async (req, res) => {
  const { cpf } = req.query;

  if (!cpf || cpf.replace(/\D/g, '').length !== 11) {
    return res.status(400).json({ mensagem: 'CPF inválido. Informe 11 dígitos.' });
  }

  const cpfLimpo = cpf.replace(/\D/g, '');
  const API_KEY = process.env.NOTAZZ_API_KEY;

  if (!API_KEY) {
    console.error('NOTAZZ_API_KEY não definida no .env');
    return res.status(500).json({ mensagem: 'Configuração incompleta no servidor.' });
  }

  try {
    // -------------------------------------------------------
    //  Requisição à API do Notazz
    //  Ajuste o endpoint e parâmetros conforme a documentação:
    //  https://app.notazz.com/docs/api/
    // -------------------------------------------------------
    const url = `https://app.notazz.com/api/pedidos?cpf=${cpfLimpo}`;

    const { default: fetch } = await import('node-fetch');

    const notazzResp = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    if (!notazzResp.ok) {
      const errorBody = await notazzResp.text();
      console.error('Erro Notazz:', notazzResp.status, errorBody);
      return res.status(notazzResp.status).json({
        mensagem: `Erro ao consultar Notazz: ${notazzResp.status}`,
      });
    }

    const dados = await notazzResp.json();

    // -------------------------------------------------------
    //  Normaliza os campos para o frontend.
    //  Ajuste os nomes dos campos conforme o retorno real da
    //  API do Notazz (consulte a documentação deles).
    // -------------------------------------------------------
    const pedidos = (dados.data || dados.pedidos || dados || []).map(p => ({
      numero:         p.numero_nf     || p.numero     || p.id        || '—',
      status:         p.status        || p.situacao   || 'Desconhecido',
      produto:        p.produto       || p.descricao  || p.item      || '—',
      valor:          p.valor_total   || p.valor      || p.total     || null,
      data_emissao:   p.data_emissao  || p.created_at || p.data      || '',
      link_pdf:       p.link_pdf      || p.url_pdf    || p.link_nf   || '',
      link_rastreio:  p.link_rastreio || p.rastreio   || p.tracking  || '',
    }));

    return res.json({ pedidos });

  } catch (err) {
    console.error('Erro interno:', err);
    return res.status(500).json({ mensagem: 'Erro interno ao processar a requisição.' });
  }
});

// Rota de health check
app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`✅ Servidor rodando em http://localhost:${PORT}`);
});
