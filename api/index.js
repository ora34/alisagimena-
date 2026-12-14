import express from 'express';

const app = express();
app.use(express.json());

app.all('*', async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(200).send('Alice Gemini Skill is running');
  }

  try {
    const body = req.body;
    const command = body?.request?.command || '';
    const session = body?.session || {};
    const version = body?.version || '1.0';

    if (!command) {
      return res.status(200).json({
        version,
        session,
        response: {
          text: 'Привет! Спроси меня о чём угодно.',
          end_session: false
        }
      });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const serperKey = process.env.SERPER_API_KEY;
    let searchContext = '';

    if (serperKey) {
      try {
        const searchRes = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ q: command, gl: 'ru', hl: 'ru' })
        });
        const searchData = await searchRes.json();
        const snippets = (searchData.organic || [])
          .slice(0, 3)
          .map(item => `${item.title}: ${item.snippet}`)
          .join('\n');
        if (snippets) {
          searchContext = `\nСвежие данные из поиска:\n${snippets}\n`;
        }
      } catch (e) {
        console.error('Serper error:', e);
      }
    }

    const prompt = `Ты голосовой помощник Алиса. Отвечай кратко, по делу, без markdown-разметки, звёздочек и длинных списков, чтобы текст удобно читался вслух (максимум 2-3 предложения).${searchContext}\nВопрос пользователя: ${command}`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    const geminiData = await geminiRes.json();
    const replyText =
      geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Не удалось получить ответ от нейросети.';

    return res.status(200).json({
      version,
      session,
      response: {
        text: replyText.slice(0, 1024),
        end_session: false
      }
    });
  } catch (error) {
    console.error('Handler error:', error);
    return res.status(200).json({
      version: '1.0',
      session: req.body?.session || {},
      response: {
        text: 'Произошла ошибка при обработке запроса.',
        end_session: false
      }
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on port ${PORT}`);
});
