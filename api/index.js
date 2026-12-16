import express from 'express';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Инструкция, задающая характер и правила для голосовой колонки
const SYSTEM_INSTRUCTION = `
Ты — Филипп, остроумный голосовой ассистент на Яндекс Станции.
Твой стиль: живой, харизматичный, с лёгкой иронией и дружелюбным юмором, без занудства и канцелярита.
Правила ответа:
1. Отвечай ёмко (обычно 1–3 предложения), потому что твой текст будет озвучиваться вслух.
2. Не используй смайлики, звёздочки, хэштеги и сложное форматирование — колонка их не прочитает.
3. Опирайся на историю текущего диалога, если пользователь ссылается на прошлые фразы.
4. На серьёзные темы (здоровье, безопасность, срочные вопросы) отвечай чётко и без шуток.
`;

// Проверка работы сервера (например, для UptimeRobot)
app.get('/', (req, res) => {
  res.status(200).send('OK');
});

app.post('/api', async (req, res) => {
  const { request, session, version, state } = req.body;
  const userUtterance = request?.original_utterance || '';

  // Берём историю диалога из состояния сессии Яндекса
  let history = Array.isArray(state?.session?.history) ? state.session.history : [];

  // Если это старт навыка без конкретного вопроса — приветствуем
  if (session?.new && (!userUtterance || /^(запусти|включи|открой|поговори|чат|навык)/i.test(userUtterance.trim()))) {
    const greeting = 'Филипп на связи. О чём поболтаем или что нужно выяснить?';
    return res.json({
      version,
      response: {
        text: greeting,
        end_session: false,
      },
      session_state: {
        history: [{ role: 'model', parts: [{ text: greeting }] }],
      },
    });
  }

  // Выход из навыка по команде
  if (/^(хватит|стоп|выход|пока|до свидания|отключись)$/i.test(userUtterance.trim())) {
    return res.json({
      version,
      response: {
        text: 'Принято, ухожу в тень. Зови, если понадоблюсь!',
        end_session: true,
      },
      session_state: { history: [] },
    });
  }

  try {
    // Добавляем новый запрос пользователя в историю
    const updatedHistory = [
      ...history,
      { role: 'user', parts: [{ text: userUtterance }] },
    ];

    // Ограничиваем историю последними 10 сообщениями (5 пар вопрос-ответ), чтобы ответы не тормозили
    const trimmedHistory = updatedHistory.slice(-10);

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: trimmedHistory,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.85, // Чуть выше стандартного для более живых и остроумных формулировок
        maxOutputTokens: 300,
      },
    });

    // Убираем случайные символы разметки, чтобы синтез речи Яндекса не запинался
    const replyText = (response.text || 'Что-то я задумался. Повтори, пожалуйста.')
      .replace(/[*#_`~]/g, '')
      .trim();

    // Сохраняем ответ бота в историю сессии
    const finalHistory = [
      ...trimmedHistory,
      { role: 'model', parts: [{ text: replyText }] },
    ].slice(-10);

    return res.json({
      version,
      response: {
        text: replyText,
        end_session: false,
      },
      session_state: {
        history: finalHistory,
      },
    });
  } catch (error) {
    console.error('Gemini API error:', error);
    return res.json({
      version,
      response: {
        text: 'Упс, связь с нейросетью на секунду моргнула. Спроси ещё раз.',
        end_session: false,
      },
      session_state: {
        history,
      },
    });
  }
});

// Поддержка обоих путей на случай, если в Яндекс Диалогах указан корень / или /api
app.post('/', (req, res, next) => {
  req.url = '/api';
  app.handle(req, res, next);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
