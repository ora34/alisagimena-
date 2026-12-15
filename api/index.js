import express from 'express';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

app.post('/', async (req, res) => {
  try {
    const { request, session, version } = req.body;
    const userMessage = (request?.original_utterance || '').trim();

    // Приветствие при первом запуске навыка или пустом сообщении
    if (session?.new || !userMessage) {
      return res.json({
        version: version || '1.0',
        session,
        response: {
          text: 'Привет! Я подключена к Gemini. О чём хочешь поговорить?',
          end_session: false,
        },
      });
    }

    // Запрос к модели
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: userMessage,
      config: {
        systemInstruction:
          'Отвечай кратко, по делу и на русском языке, так как ответ будет озвучен голосом.',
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

    return res.json({
      version: req.body?.version || '1.0',
      session: req.body?.session,
      response: {
        text: 'Что-то пошло не так, повтори, пожалуйста.',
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
