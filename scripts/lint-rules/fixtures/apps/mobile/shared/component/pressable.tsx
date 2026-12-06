declare function Pressable(_: object): null;

export const bare = <Pressable onPress={() => undefined} />; // ✗ usePressableRole
