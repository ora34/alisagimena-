import express from 'express';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.post('/', async (req, res) => {
  try {
    const { request, session, version } = req.body;
    const userMessage = request?.original_utterance || '';

    // Приветствие при запуске навыка
    if (!userMessage.trim()) {
      return res.json({
        version: version || '1.0',
        session,
        response: {
          text: 'Привет! Я подключена к Gemini. О чём хочешь поговорить?',
          end_session: false,
        },
      });
    }

    // Запрос к модели с отключенным режимом размышлений для скорости
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userMessage,
      config: {
        systemInstruction:
          'Отвечай кратко, по делу и на русском языке, так как ответ будет озвучен голосовым помощником Алисой. Избегай сложного форматирования, списков со звёздочками и длинных текстов (до 400 символов).',
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const replyText = response.text || 'Не удалось получить ответ от нейросети.';
    const safeText = replyText.slice(0, 1000);

    return res.json({
      version: version || '1.0',
      session,
      response: {
        text: safeText,
        end_session: false,
      },
    });
  } catch (error) {
    console.error('Ошибка Gemini API:', error);

    const errorDetails = error?.message || String(error);

    return res.json({
      version: req.body?.version || '1.0',
      session: req.body?.session,
      response: {
        text: `Ошибка сервера: ${errorDetails}`.slice(0, 1000),
        end_session: false,
      },
    });
  }
});

app.get('/', (req, res) => {
  res.send('Сервер навыка Алисы работает!');
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
