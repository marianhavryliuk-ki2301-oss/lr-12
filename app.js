import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// підключення до Supabase (вставити свої дані)
const db = createClient("https://homdzgkuvvwadkadgayw.supabase.co", "sb_publishable_moW_ydnzojroXmAWn6E18A_10it2wOD");

// швидкий пошук елементів
const $ = (selector) => document.querySelector(selector);

// елементи сторінки
const authStatus = $('#auth-status');
const authForms = $('#auth-forms');
const userPanel = $('#user-panel');
const userInfo = $('#user-info');
const status = $('#status');
const list = $('#books-list');
const adminPanel = $('#admin-panel');
const formStatus = $('#form-status');
const bookForm = $('#book-form');
const bookIdInput = $('#book-id');
const titleInput = $('#title');
const authorInput = $('#author');
const saveButton = $('#save-button');
const cancelButton = $('#cancel-button');

let isAdmin = false;
let books = [];

// очищення форми книги
function resetBookForm() {
  bookForm.reset();
  bookIdInput.value = '';
  saveButton.textContent = 'Додати книгу';
  cancelButton.hidden = true;
}

// перемикання панелі адміна
function setAdminState(value) {
  isAdmin = value;
  adminPanel.hidden = !value;
  if (!value) resetBookForm();
}

// вивід списку книг
function showBooks() {
  list.replaceChildren();

  if (books.length === 0) {
    status.textContent = 'Записів немає.';
    return;
  }

  for (const book of books) {
    const item = document.createElement('li');
    const description = document.createElement('span');
    description.textContent = `${book.title} – ${book.author}`;
    item.append(description);

    // кнопки тільки для адміна
    if (isAdmin) {
      const actions = document.createElement('div');
      actions.className = 'book-actions';

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.textContent = 'Редагувати';
      editButton.addEventListener('click', () => startEditing(book));

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.textContent = 'Видалити';
      deleteButton.addEventListener('click', () => deleteBook(book.id));

      actions.append(editButton, deleteButton);
      item.append(actions);
    }

    list.append(item);
  }

  status.textContent = `Знайдено книг: ${books.length}`;
}

// завантаження книг з бази
async function loadBooks() {
  status.textContent = 'Завантаження книг...';
  list.replaceChildren();

  try {
    const { data, error } = await db
      .from('books')
      .select('id, title, author')
      .order('id', { ascending: true });

    if (error) throw error;
    books = data ?? [];
    showBooks();
  } catch (error) {
    console.error('Помилка читання:', error);
    books = [];
    status.textContent = 'Не вдалося завантажити книги.';
  }
}

// перевірка поточного користувача і ролі
async function updateAuthState() {
  setAdminState(false);
  userPanel.hidden = true;
  authForms.hidden = true;

  try {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) {
      authForms.hidden = false;
      authStatus.textContent = 'Вхід не виконано.';
      return;
    }

    userInfo.textContent = `Користувач: ${data.user.email}`;
    userPanel.hidden = false;

    try {
      const { data: result, error: roleError } = await db.rpc('check_admin');
      if (roleError) throw roleError;

      setAdminState(result === true);
      authStatus.textContent = isAdmin
        ? 'Виконано вхід адміністратора.'
        : 'Виконано вхід звичайного користувача.';
    } catch (roleError) {
      console.error('Помилка перевірки ролі:', roleError);
      authStatus.textContent = 'Вхід виконано, але роль не вдалося перевірити.';
    }
  } catch (error) {
    console.error('Помилка автентифікації:', error);
    authForms.hidden = false;
    authStatus.textContent = 'Не вдалося перевірити сеанс.';
  } finally {
    await loadBooks();
  }
}

// реєстрація
$('#register-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  authStatus.textContent = 'Реєстрація...';

  try {
    const { data, error } = await db.auth.signUp({
      email: $('#register-email').value.trim(),
      password: $('#register-password').value
    });

    if (error) throw error;
    form.reset();

    if (data.session) {
      await updateAuthState();
    } else {
      authStatus.textContent = 'Перевірте електронну пошту для підтвердження реєстрації.';
    }
  } catch (error) {
    console.error('Помилка реєстрації:', error);
    authStatus.textContent = 'Не вдалося зареєструвати користувача.';
  } finally {
    button.disabled = false;
  }
});

// вхід
$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  authStatus.textContent = 'Виконується вхід...';

  try {
    const { error } = await db.auth.signInWithPassword({
      email: $('#login-email').value.trim(),
      password: $('#login-password').value
    });

    if (error) throw error;
    form.reset();
    await updateAuthState();
  } catch (error) {
    console.error('Помилка входу:', error);
    authStatus.textContent = 'Не вдалося виконати вхід.';
  } finally {
    button.disabled = false;
  }
});

// вихід
$('#logout-button').addEventListener('click', async () => {
  try {
    const { error } = await db.auth.signOut();
    if (error) throw error;
    await updateAuthState();
  } catch (error) {
    console.error('Помилка виходу:', error);
    authStatus.textContent = 'Не вдалося завершити сеанс.';
  }
});

// заповнення форми для редагування
function startEditing(book) {
  if (!isAdmin) return;
  bookIdInput.value = String(book.id);
  titleInput.value = book.title;
  authorInput.value = book.author;
  saveButton.textContent = 'Зберегти зміни';
  cancelButton.hidden = false;
  formStatus.textContent = `Редагування книги № ${book.id}`;
}

// скасування редагування
cancelButton.addEventListener('click', () => {
  resetBookForm();
  formStatus.textContent = '';
});

// додавання або оновлення книги
bookForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!isAdmin) return;

  const title = titleInput.value.trim();
  const author = authorInput.value.trim();
  const bookId = bookIdInput.value;

  // перевірка введених даних
  if (!title || !author || title.length > 150 || author.length > 150) {
    formStatus.textContent = 'Перевірте назву книги та автора.';
    return;
  }

  saveButton.disabled = true;
  formStatus.textContent = 'Збереження запису...';

  try {
    const query = bookId
      ? db.from('books').update({ title, author }).eq('id', Number(bookId))
      : db.from('books').insert({ title, author });

    const { error } = await query;
    if (error) throw error;

    resetBookForm();
    await loadBooks();
    formStatus.textContent = bookId ? 'Зміни збережено.' : 'Книгу додано.';
  } catch (error) {
    console.error('Помилка збереження:', error);
    formStatus.textContent = 'Не вдалося зберегти запис.';
  } finally {
    saveButton.disabled = false;
  }
});

// видалення книги
async function deleteBook(bookId) {
  if (!isAdmin || !confirm('Видалити вибрану книгу?')) return;
  formStatus.textContent = 'Видалення книги...';

  try {
    const { error } = await db.from('books').delete().eq('id', bookId);
    if (error) throw error;

    await loadBooks();
    formStatus.textContent = 'Книгу видалено.';
  } catch (error) {
    console.error('Помилка видалення:', error);
    formStatus.textContent = 'Не вдалося видалити книгу.';
  }
}

// запуск при відкритті сторінки
await updateAuthState();
