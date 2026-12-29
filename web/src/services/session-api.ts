import axios from "axios";

export const sessionApi = axios.create({ withCredentials: true });
