import { redirect } from "next/navigation";

export default function CarterasPage() {
  redirect("/configuracion?tab=carteras");
}
