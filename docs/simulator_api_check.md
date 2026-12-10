# Grade simulator: API check (Assel + Raniya)

Frontend: `frontend/src/app/components/grade-simulator/grade-simulator.ts`
Backend: `GET /api/courses/my-standing/` → `backend/courses/views.py` (`my_standing`, `course_standing`)

## What the frontend expects vs what the API sends

| Field (frontend interface) | Type expected | API sends | OK? |
|---|---|---|---|
| `midterm_weight` | number | `0.6` | ✅ |
| `final_weight` | number | `0.4` | ✅ |
| `courses[]` | array | array of enrolled courses | ✅ |
| `courses[].course_id` | number | `1` | ✅ |
| `courses[].code` | string | `"CS101"` | ✅ |
| `courses[].title` | string | `"Databases"` | ✅ |
| `courses[].graded` | number | `2` | ✅ |
| `courses[].current_midterm_avg` | number or null | `80.0`, or `null` if nothing is graded | ✅ |
| `courses[].midterm_weight` | number | `0.6` | ✅ |
| `courses[].final_weight` | number | `0.4` | ✅ |

The API also sends extra fields the simulator does not use: `student`, `credits`, `teacher`,
`assignments_total`, `submitted`, `midterm_points`, `final_needed_for_70`, `final_needed_for_90`.
Extra fields do not break anything.

Access: student → `200`, teacher → `403` (the frontend already hides the simulator for teachers).

## Решено: веса по курсам
API отдаёт `midterm_weight` и `final_weight` в каждом элементе `courses[]`.
Фронтенд использует веса курса, а общие 0.6 / 0.4 берёт только как запасной вариант.
Проверено: при весах 0.5 / 0.5 слайдер показывает 50%, итог при Midterm 80 и Final 70 равен 75;
при возврате 0.6 / 0.4 итог 76.

## How to check together (5 minutes)
1. Both: `git pull`, backend `pip install -r requirements.txt`, `.env` from `.env.example`, `python manage.py runserver`.
2. Frontend: `npm start`, log in as `aruzhan` / `password123`, open **My courses**.
3. Open DevTools → Network → request `my-standing` → compare the response with the table above.
4. Move the Final slider: total for CS102 with Final 70 should be 80×0.6 + 70×0.4 = **76**.
5. As a teacher (`marat`) the simulator must not be shown.
