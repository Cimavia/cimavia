declare function Pressable(_: object): null;
declare const props: object;
declare const visible: boolean;

export const bare = <Pressable onPress={() => undefined}><span /></Pressable>; // ✗ usePressableRole
export const selfClosing = <Pressable onPress={() => undefined} />; // ✗ usePressableRole
export const spread = <Pressable {...props} />; // ✗ usePressableRole
export const computed = <Pressable accessible={!visible} />; // ✗ usePressableRole
export const compared = <Pressable accessible={visible === false} />; // ✗ usePressableRole
export const ternary = <Pressable accessible={visible ? false : true} />; // ✗ usePressableRole
export const roleInProp = <Pressable left={<span role="img" />} />; // ✗ usePressableRole
export const nested = <span><Pressable /></span>; // ✗ usePressableRole

// Le rôle, sous l'une ou l'autre orthographe, même calculé ; ou un Pressable retiré de l'accessibilité.
export const button = <Pressable onPress={() => undefined} accessibilityRole="button"><span /></Pressable>;
export const link = <Pressable role="link" />;
export const either = (tab: boolean) => <Pressable accessibilityRole={tab ? "tab" : "button"} />;
export const hidden = <Pressable accessible={false} />;
