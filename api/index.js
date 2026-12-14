import express from 'express';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json());

// Клиент автоматически берёт ключ из переменной GEMINI_API_KEY в настройках Render
const ai = new GoogleGenAI();

app.post('/', async (req, res) => {
  try {
    const body = req.body || {};
    const request = body.request || {};
    const session = body.session || {};
    const version = body.version || '1.0';

    const userText = (request.original_utterance || request.command || '').trim();

    // Приветствие при первом запуске навыка
    if (session.new && !userText) {
      return res.json({
        version,
        session,
        response: {
          text: 'Привет! Я навык на базе Gemini. Задайте любой вопрос.',
          end_session: false,
        },
      });
    }

    // Запрос к актуальной модели Gemini
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: userText || 'Привет',
      config: {
        systemInstruction:
          'Ты голосовой помощник в Яндекс Алисе. Отвечай кратко, по делу, без Markdown-разметки, звёздочек и длинных списков, чтобы текст удобно читался вслух. Максимум 3-4 предложения.',
      },
    });

    const replyText =
      response.text?.trim() || 'Не удалось получить ответ от нейросети. Попробуйте спросить иначе.';

    // Ограничение длины ответа под лимиты Алисы (1024 символа)
    const safeText = replyText.slice(0, 1020);

    return res.json({
      version,
      session,
      response: {
        text: safeText,
        end_session: false,
      },
    });
  } catch (error) {
    console.error('Ошибка при обработке запроса:', error);
    return res.json({
      version: req.body?.version || '1.0',
      session: req.body?.session || {},
      response: {
        text: 'Произошла внутренняя ошибка сервера. Проверьте настройки API-ключа.',
        end_session: false,
      },
    });
  }
});

// Проверка работы сервера при открытии ссылки в браузере
app.get('/', (req, res) => {
  res.send('Сервер навыка Алисы запущен и работает.');
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
