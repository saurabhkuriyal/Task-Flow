import AuthCode from '@/models/AuthCode.model';
import dbConnect from "@/utils/db";
export async function saveAuthCode(data: object) {
  await dbConnect();
  await AuthCode.create(data);
}

export async function findAndDeleteAuthCode(code: string) {
  await dbConnect();
  return AuthCode.findOneAndDelete({ code: String(code) }); // single use
}