#include "C9Geometry.h"
#include "Materials/MaterialInterface.h"
#include "Materials/Material.h"

void FC9Geometry::Box(FVector Center, FVector Size, FLinearColor Color, float Radius)
{
    const FVector H = Size * .5;
    const float R = FMath::Clamp(Radius, .05f, (float)H.GetMin() * .95f);
    const FVector Core = H - FVector(R);
    // Each face has four samples on each axis, rounding its edges and corners.
    const FVector N[6] = { FVector::ForwardVector, -FVector::ForwardVector,
        FVector::RightVector, -FVector::RightVector, FVector::UpVector, -FVector::UpVector };
    const FVector U[6] = { FVector::RightVector, -FVector::RightVector,
        -FVector::ForwardVector, FVector::ForwardVector, FVector::ForwardVector, FVector::ForwardVector };
    const FVector V[6] = { FVector::UpVector, FVector::UpVector,
        FVector::UpVector, FVector::UpVector, FVector::RightVector, -FVector::RightVector };
    for (int32 Face = 0; Face < 6; ++Face)
    {
        const float HU = FVector::DotProduct(H, U[Face].GetAbs());
        const float HV = FVector::DotProduct(H, V[Face].GetAbs());
        const float HN = FVector::DotProduct(H, N[Face].GetAbs());
        const float A[4] = {-HU, -HU+R, HU-R, HU};
        const float B[4] = {-HV, -HV+R, HV-R, HV};
        const int32 Start = Vertices.Num();
        for (int32 J=0; J<4; ++J) for (int32 I=0; I<4; ++I)
        {
            const FVector P = N[Face]*HN + U[Face]*A[I] + V[Face]*B[J];
            const FVector C(FMath::Clamp(P.X,-Core.X,Core.X),
                FMath::Clamp(P.Y,-Core.Y,Core.Y), FMath::Clamp(P.Z,-Core.Z,Core.Z));
            const FVector Normal = (P-C).GetSafeNormal();
            Vertices.Add(Center+C+Normal*R);
            Normals.Add(Normal);
            UV.Add(FVector2D((A[I]+HU)/100.f,(B[J]+HV)/100.f));
            Colors.Add(Color);
            Tangents.Add(FProcMeshTangent(U[Face], false));
        }
        for (int32 J=0; J<3; ++J) for (int32 I=0; I<3; ++I)
        {
            const int32 A0=Start+J*4+I, B0=A0+1, C0=A0+5, D0=A0+4;
            Triangles.Append({A0,C0,B0,A0,D0,C0});
        }
    }
}

void FC9Geometry::Apply(UProceduralMeshComponent* Mesh, int32 Section) const
{
    Mesh->CreateMeshSection_LinearColor(Section, Vertices, Triangles, Normals, UV,
        Colors, Tangents, false, false);
}

UMaterialInterface* C9Art::Surface()
{
    UMaterialInterface* M = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/CELLULE9_Art/M_Surface.M_Surface"));
    return M ? M : UMaterial::GetDefaultMaterial(MD_Surface);
}
UMaterialInterface* C9Art::Glow()
{
    UMaterialInterface* M = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/CELLULE9_Art/M_Glow.M_Glow"));
    return M ? M : Surface();
}
FLinearColor C9Art::Ivory() { return FLinearColor(.53f,.49f,.37f); }
FLinearColor C9Art::Enamel() { return FLinearColor(.19f,.28f,.25f); }
FLinearColor C9Art::Metal() { return FLinearColor(.085f,.105f,.10f); }
FLinearColor C9Art::Rubber() { return FLinearColor(.038f,.047f,.045f); }
FLinearColor C9Art::Seat() { return FLinearColor(.22f,.095f,.055f); }
FLinearColor C9Art::Glass() { return FLinearColor(.025f,.055f,.065f); }
FLinearColor C9Art::Amber() { return FLinearColor(.8f,.34f,.07f); }
FLinearColor C9Art::Tube() { return FLinearColor(.56f,.76f,.69f); }
