import PushNavigator from "./PushNavigator";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PushNavigator />
      {children}
    </>
  );
}
