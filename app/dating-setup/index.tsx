import { Redirect } from "expo-router";

export default function DatingSetupIndex() {
  return <Redirect href={"/dating-setup/identity" as never} />;
}
