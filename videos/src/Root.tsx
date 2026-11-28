import { Composition, Folder, Still } from "remotion";
import { StlPreview } from "./mambo/StlPreview";
import { Miniatura, NaceUnTubito, naceSchema, thumbSchema } from "./mambo/NaceUnTubito";
import { HelloWorld } from "./HelloWorld";
import { Logo } from "./HelloWorld/Logo";
import { Title } from "./HelloWorld/Title";

// Each <Composition> is an entry in the sidebar!

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Elements">
        <Composition
          id="Logo"
          component={Logo}
          durationInFrames={150}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{
            logoColor1: "#91EAE4",
            logoColor2: "#86A8E7",
          }}
        />
        <Composition
          id="Title"
          component={Title}
          durationInFrames={115}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{
            titleText: "Welcome to Remotion",
            titleColor: "#000000",
          }}
        />
      </Folder>
      <Composition
        // You can take the "id" to render a video:
        // bunx remotion render HelloWorld
        id="HelloWorld"
        component={HelloWorld}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
        // You can override these props for each render:
        // https://www.remotion.dev/docs/parametrized-rendering
        defaultProps={{
          titleText: "Welcome to Remotion",
          titleColor: "#000000",
        }}
      />

      <Folder name="MamboLab">
        <Still id="Control-STL" component={StlPreview} width={1080} height={1080} defaultProps={{ name: "fantasma" }} />
        {[
          { id: "NaceUnTubito-20s", cut: "20" as const, showText: true },
          { id: "NaceUnTubito-10s", cut: "10" as const, showText: true },
          { id: "NaceUnTubito-20s-SinTexto", cut: "20" as const, showText: false },
          { id: "NaceUnTubito-10s-SinTexto", cut: "10" as const, showText: false },
        ].map((c) => (
          <Composition
            key={c.id}
            id={c.id}
            component={NaceUnTubito}
            schema={naceSchema}
            durationInFrames={c.cut === "20" ? 600 : 300}
            fps={30}
            width={1080}
            height={1920}
            defaultProps={{
              cut: c.cut,
              showText: c.showText,
              episode: 1,
              optionA: "Duende",
              optionB: "Alien",
              character: "fantasma" as const,
              rawColor: "#9d9c97",
              headColor: "#f3f1ea",
              tubeColor: "#151515",
              withAudio: true,
            }}
          />
        ))}
        {[1, 2, 3].map((v) => (
          <Still
            key={v}
            id={`Miniatura-${v}`}
            component={Miniatura}
            schema={thumbSchema}
            width={1080}
            height={1920}
            defaultProps={{
              variant: v,
              cut: "20" as const,
              showText: false,
              episode: 1,
              optionA: "Duende",
              optionB: "Alien",
              character: "fantasma" as const,
              rawColor: "#9d9c97",
              headColor: "#f3f1ea",
              tubeColor: "#151515",
              withAudio: false,
            }}
          />
        ))}
      </Folder>
    </>
  );
};
