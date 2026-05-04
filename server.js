const express = require('express');
const cors = require('cors');
const https = require('https');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json());

function httpsGet(url, headers) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: 'GET', headers }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.get('/pedidos', async (req, res) => {
  const { cpf } = req.query;

  if (!cpf || cpf.replace(/\D/g, '').length !== 11) {
    return res.status(400).json({ mensagem: 'CPF inválido. Informe 11 dígitos.' });
  }

  const cpfLimpo = cpf.replace(/\D/g, '');
  const API_KEY = process.env.NOTAZZ_API_KEY;

  if (!API_KEY) {
    return res.status(500).json({ mensagem: 'NOTAZZ_API_KEY não configurada no servidor.' });
  }

  try {
    const url = `https://app.notazz.com/api/notas?document=${cpfLimpo}`;

    const { status, body } = await httpsGet(url, {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    });

    console.log('Notazz status:', status);
    console.log('Notazz body:', body);

    if (status === 401 || status === 403) {
      return res.status(401).json({ mensagem: 'Chave da API inválida ou sem permissão.' });
    }

    let dados;
    try {
      dados = JSON.parse(body);
    } catch {
      return res.status(500).json({ mensagem: 'Resposta inesperada da API Notazz.', raw: body });
    }

    const lista = dados.data || dados.notas || dados.pedidos || dados || [];
    const pedidos = (Array.isArray(lista) ? lista : [lista]).map(p => ({
      numero:        p.numero_nf     || p.numero     || p.id        || '—',
      status:        p.status        || p.situacao   || 'Desconhecido',
      produto:       p.produto       || p.descricao  || p.item      || '—',
      valor:         p.valor_total   || p.valor      || p.total     || null,
      data_emissao:  p.data_emissao  || p.created_at || p.data      || '',
      link_pdf:      p.link_pdf      || p.url_pdf    || p.link_nf   || '',
      link_rastreio: p.link_rastreio || p.rastreio   || p.tracking  || '',
    }));

    return res.json({ pedidos });

  } catch (err) {
    console.error('Erro interno:', err);
    return res.status(500).json({ mensagem: 'Erro interno: ' + err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
