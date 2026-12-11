import { update } from "../helpers/update.js";

export function useLogin(
  usernameInput,
  password,
  stayLoggedIn,
  onLoginSuccess,
) {
  async function handleSubmit(event) {
    event.preventDefault();

    const data = await update(
      {
        usernameInput,
        password,
        stayLoggedIn,
      },
      "POST",
      "login",
    );

    if (data.noUser) {
      alert("That username does not exist!");
    } else if (data.loginSuccessful) {
      window.location.reload();
    } else {
      alert("Wrong Password!");
    }
  }

  return { handleSubmit };
}

export default useLogin;
