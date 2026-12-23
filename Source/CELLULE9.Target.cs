using UnrealBuildTool;
using System.Collections.Generic;

public class CELLULE9Target : TargetRules
{
    public CELLULE9Target(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("CELLULE9");
    }
}
